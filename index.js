import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

export const name = 'deliverable-projects'
export const inject = [
  'tools', 'sessions', 'agents', 'sessionTitle', 'workingDirectory', 'commands', 'llm', 'webServer', 'workspaceRegistry',
]

const ROUTE_PREFIX = '/dsh-deliverable-projects'
const WRITE_TOOLS = new Set(['write', 'edit', 'apply_patch', 'str_replace_editor', 'notebook_edit'])
const SHELL_TOOLS = new Set(['pwsh', 'bash'])
const EXTRA_WRITE_TOOLS = new Set([
  'ppt_template_create_project',
  'pptd_write_file', 'pptd_add_asset', 'pptd_import', 'pptd_render',
  'pptx_master_prepare', 'pptx_master_plan_native', 'pptx_master_author',
  'pptx_master_edit_native', 'pptx_master_apply_native_file', 'pptx_master_export',
  'pptx_master_revise_deck',
  'office_template', 'office_template_write',
])
const EXTRA_WRITE_NAME = /^(?:pptd_|pptx_master_|ppt_|office_|document_)/i
const EXTRA_WRITE_VERB = /(?:write|render|export|import|add_asset|create|prepare|apply|edit|revise|author|convert|recalc|save|plan)/i
const EXTRA_OUTPUT_KEYS = new Set([
  'output_path', 'output_file', 'output_directory', 'output_dir', 'output',
  'project_path', 'asset_path', 'file_path', 'file', 'save_path', 'dest_path',
  'destination', 'target_path', 'docx_path', 'xlsx_path',
])
const MAX_BODY = 64 * 1024

function dataFile() {
  const home = (process.env.DSH_HOME && process.env.DSH_HOME.trim())
    ? process.env.DSH_HOME.trim()
    : path.join(os.homedir(), '.dsh')
  return path.join(home, 'data', 'deliverable-projects', 'state.json')
}

function emptyState() {
  return { version: 1, projects: {}, bindings: {} }
}

function loadState() {
  const file = dataFile()
  const legacy = path.join(path.dirname(path.dirname(path.dirname(file))), 'deliverable-projects.json')
  const source = fs.existsSync(file) ? file : legacy
  if (!fs.existsSync(source)) return emptyState()
  try {
    const parsed = JSON.parse(fs.readFileSync(source, 'utf8'))
    if (!parsed || typeof parsed !== 'object') return emptyState()
    return {
      version: 1,
      projects: parsed.projects && typeof parsed.projects === 'object' ? parsed.projects : {},
      bindings: parsed.bindings && typeof parsed.bindings === 'object' ? parsed.bindings : {},
    }
  } catch (error) {
    try {
      const backup = `${source}.corrupt-${Date.now()}`
      fs.copyFileSync(source, backup)
      console.warn(`[deliverable-projects] state file is unreadable; backed up to ${backup}: ${error?.message || error}`)
    } catch {}
    return emptyState()
  }
}

function saveState(state) {
  const file = dataFile()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const text = JSON.stringify(state, null, 2)
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  fs.writeFileSync(tmp, text, 'utf8')
  try {
    fs.renameSync(tmp, file)
  } catch {
    fs.writeFileSync(file, text, 'utf8')
    try { fs.unlinkSync(tmp) } catch {}
  }
}

function norm(p) {
  const resolved = path.resolve(String(p))
  return resolved.length > 3 ? resolved.replace(/[\\/]+$/, '') : resolved
}

function samePath(a, b) {
  const na = norm(a)
  const nb = norm(b)
  return process.platform === 'win32' ? na.toLowerCase() === nb.toLowerCase() : na === nb
}

function isInside(root, target) {
  const r = norm(root)
  const t = norm(target)
  if (process.platform === 'win32') {
    const rl = r.toLowerCase()
    const tl = t.toLowerCase()
    return tl === rl || tl.startsWith(`${rl}\\`)
  }
  return t === r || t.startsWith(`${r}/`)
}

function resolveFrom(cwd, p) {
  return path.isAbsolute(p) ? norm(p) : norm(path.join(cwd, p))
}

function existsDir(p) {
  try { return fs.statSync(p).isDirectory() } catch { return false }
}

function dirBirthtime(p) {
  try {
    const stat = fs.statSync(p)
    return stat.isDirectory() ? stat.birthtimeMs : undefined
  } catch {
    return undefined
  }
}

function projectDirValid(project) {
  if (!project || !existsDir(project.path)) return false
  if (typeof project.dirBirthtimeMs === 'number' && Number.isFinite(project.dirBirthtimeMs)) {
    const current = dirBirthtime(project.path)
    if (typeof current !== 'number' || Math.abs(current - project.dirBirthtimeMs) > 100) return false
  }
  return true
}

function stamp(date = new Date()) {
  return `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
}

function parseDatedTitle(raw) {
  const text = String(raw ?? '').trim()
  const match = /^((?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))-(.+)$/.exec(text)
  if (!match) return null
  const subject = match[2].trim()
  return subject ? { date: match[1], subject } : null
}

function sessionStamp(session, fallbackTime) {
  const created = session?.header?.createdAt
  const time = typeof created === 'number' && Number.isFinite(created) && created > 0
    ? created
    : (typeof fallbackTime === 'number' && Number.isFinite(fallbackTime) ? fallbackTime : Date.now())
  return stamp(new Date(time))
}

function sanitizeSubject(raw, max = 44) {
  let s = String(raw ?? '')
  s = s.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ')
  s = s.replace(/[`"'“”‘’《》【】]/g, '')
  s = s.replace(/^\s*\d{2,4}\s*[-_—|｜]\s*/, '')
  s = s.replace(/^\s*#+\s*/, '')
  s = s.replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  if (!s) s = '未命名主题'
  const chars = Array.from(s)
  if (chars.length > max) s = chars.slice(0, max).join('').replace(/[. ]+$/, '')
  return s || '未命名主题'
}

function sanitizeDirName(raw, max = 80) {
  let s = String(raw ?? '')
  s = s.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  if (!s) return ''
  if (s === '.' || s === '..') return ''
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s)) return ''
  const chars = Array.from(s)
  if (chars.length > max) s = chars.slice(0, max).join('').replace(/[. ]+$/, '')
  return s
}

function uniqueDir(root, baseName) {
  let name = baseName
  let dir = path.join(root, name)
  let n = 1
  while (fs.existsSync(dir)) {
    n += 1
    name = `${baseName}-${n}`
    dir = path.join(root, name)
  }
  return { dir, name }
}

function messageText(message) {
  const content = message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map(block => block && block.type === 'text' && typeof block.text === 'string' ? block.text : '').filter(Boolean).join('\n')
  }
  return ''
}

function conversationExcerpt(session) {
  let messages = []
  try { messages = session.deriveMessages() } catch {}
  const picked = []
  for (const message of messages) {
    if (!message || (message.role !== 'user' && message.role !== 'assistant')) continue
    const text = messageText(message).trim()
    if (!text) continue
    picked.push({ role: message.role, text: text.slice(0, 700) })
  }
  const selected = picked.length <= 6 ? picked : [...picked.slice(0, 2), ...picked.slice(-4)]
  return selected.map(m => `${m.role}: ${m.text}`).join('\n').slice(0, 3200)
}

function requestRoute(ctx, session) {
  try {
    const header = session.requestHeader?.()
    if (header?.config?.provider && header?.config?.model) return header.config
  } catch {}
  try {
    const events = session.snapshotEvents?.() || []
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const event = events[i]
      if (event?.type === 'request/header') {
        const config = event.data?.header?.config
        if (config?.provider && config?.model) return config
      }
    }
  } catch {}
  try {
    const selected = ctx.get('agentDefaultModel')?.currentSelection?.()
    if (selected?.provider && selected?.model) return selected
  } catch {}
  return null
}

async function generateSubject(ctx, session, signal) {
  const excerpt = conversationExcerpt(session)
  if (!excerpt) return null
  const route = requestRoute(ctx, session)
  if (!route) return null
  const llm = ctx.get('llm')
  if (!llm) return null
  const system = [
    '你为一次助手会话生成一个简洁的项目主题名，用于交付物文件夹。',
    '只输出主题名本身，不要日期前缀、编号、引号、书名号、标点符号、解释、Markdown、路径分隔符。',
    '中文不超过 12 个字，英文不超过 6 个词；使用会话的主要语言。',
    '主题名应概括这次会话真正要做的项目或任务。',
  ].join('\n')
  const input = `请根据下面的对话片段总结项目主题名：\n${excerpt}`
  const timeout = AbortSignal.timeout(8000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  try {
    const call = await llm.prepareCall({ provider: route.provider, model: route.model, maxTokens: 64 }, combined)
    const stream = call.stream({
      ...call.config,
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
      sessionId: session.id,
      purpose: 'session-title',
      signal: combined,
    })
    let text = ''
    for await (const chunk of stream) {
      if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
      if (chunk?.type === 'finish' && chunk.reason && (chunk.reason.kind === 'error' || chunk.reason.kind === 'aborted')) break
    }
    const line = text.split(/\r?\n/).map(s => s.trim()).find(Boolean) || ''
    const cleaned = line.replace(/^["'“”]+|["'“”]+$/g, '').replace(/[。.!！]+$/g, '').trim()
    return cleaned || null
  } catch (error) {
    console.warn('[deliverable-projects] title generation failed:', error?.message || error)
    return null
  }
}

function fallbackSubject(ctx, session) {
  let title = ''
  try { title = ctx.sessionTitle.get(session)?.title || '' } catch {}
  if (title && !/^(新会话|新对话|new chat|new session|untitled)$/i.test(title.trim())) return title
  const excerpt = conversationExcerpt(session)
  const first = excerpt.split('\n').find(line => line.startsWith('user:'))
  if (first) return first.slice(5).trim().slice(0, 40)
  return '新项目'
}

function listState(state, workspacePath) {
  const projects = Object.values(state.projects).map(project => ({
    ...project,
    valid: projectDirValid(project),
  }))
  const result = { ok: true, projects, bindings: { ...state.bindings } }
  if (workspacePath) {
    try {
      const ws = norm(workspacePath)
      result.workspacePath = ws
      result.dirs = fs.readdirSync(ws, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules')
        .map(entry => ({ name: entry.name, path: path.join(ws, entry.name) }))
    } catch {
      result.dirs = []
    }
  }
  return result
}

function bindTitles(project) {
  return { id: project.id, name: project.name, path: project.path, workspacePath: project.workspacePath }
}

export function apply(ctx, config = {}) {
  let state = loadState()
  const api = { state, ctx }

  const getSession = (sessionId) => ctx.sessions.get(sessionId)
  const getAgent = (sessionId) => ctx.agents.get(sessionId)

  function effectiveProject(session) {
    let current = session
    let depth = 0
    while (current && depth < 20) {
      const projectId = state.bindings[current.id]
      if (projectId && state.projects[projectId]) return state.projects[projectId]
      const lineageChild = current.header?.origin === 'subagent' || current.header?.origin === 'side'
      const parentId = lineageChild ? current.header?.parentSession : undefined
      current = parentId ? ctx.sessions.get(parentId) : undefined
      depth += 1
    }
    return null
  }

  function rootSessionOf(session) {
    let current = session
    let depth = 0
    while ((current?.header?.origin === 'subagent' || current?.header?.origin === 'side')
      && current.header.parentSession && depth < 20) {
      const parent = ctx.sessions.get(current.header.parentSession)
      if (!parent) break
      current = parent
      depth += 1
    }
    return current
  }

  function workspaceForSession(session) {
    try {
      const list = ctx.workspaceRegistry?.list?.() || []
      const direct = list.find(workspace => Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(session.id))
      if (direct) return direct
      const headerCwd = session.header?.cwd
      if (headerCwd) return list.find(workspace => samePath(workspace.path, headerCwd))
    } catch {}
    return undefined
  }

  function adoptProject(session, dir, workspacePath) {
    let project = Object.values(state.projects).find(item => samePath(item.path, dir))
    if (!project) {
      const now = new Date().toISOString()
      project = {
        id: crypto.randomUUID(),
        name: path.basename(dir),
        path: norm(dir),
        workspacePath: norm(workspacePath),
        dirBirthtimeMs: dirBirthtime(dir),
        createdAt: now,
        updatedAt: now,
      }
      state.projects[project.id] = project
    } else {
      project.dirBirthtimeMs = dirBirthtime(dir)
      project.workspacePath = norm(workspacePath)
    }
    state.bindings[session.id] = project.id
    saveState(state)
    return project
  }

  async function createProjectForSession(session, agent, workspaceRoot, signal) {
    if (!existsDir(workspaceRoot)) {
      throw new Error(`工作区目录不存在：${workspaceRoot}`)
    }
    let snapshot
    try { snapshot = ctx.sessionTitle.get(session) } catch {}
    const existingTitle = String(snapshot?.title || '').trim()
    const parsed = parseDatedTitle(existingTitle)
    let date = sessionStamp(session)
    let subject
    if (parsed) {
      date = parsed.date
      subject = sanitizeSubject(parsed.subject, 36)
    } else if (existingTitle && snapshot?.source?.kind !== 'fallback') {
      subject = sanitizeSubject(existingTitle, 36)
    } else {
      let generated = await generateSubject(ctx, session, signal)
      if (!generated) generated = fallbackSubject(ctx, session)
      subject = sanitizeSubject(generated, 36)
    }
    const { dir, name: dirName } = uniqueDir(workspaceRoot, `${date}-${subject}`)
    fs.mkdirSync(dir, { recursive: false })
    try {
      await ctx.workingDirectory.set(agent, dir, signal)
    } catch (error) {
      try { fs.rmdirSync(dir) } catch {}
      throw error
    }
    const now = new Date().toISOString()
    const project = {
      id: crypto.randomUUID(),
      name: dirName,
      path: dir,
      workspacePath: norm(workspaceRoot),
      dirBirthtimeMs: dirBirthtime(dir),
      createdAt: now,
      updatedAt: now,
    }
    state.projects[project.id] = project
    state.bindings[session.id] = project.id
    saveState(state)
    try {
      if (existingTitle !== dirName) ctx.sessionTitle.rename(session, dirName)
    } catch (error) {
      console.warn('[deliverable-projects] title rename failed:', error?.message || error)
    }
    return project
  }

  async function bindExisting(sessionId, workspacePath, { projectId, dirPath }) {
    const session = getSession(sessionId)
    const agent = getAgent(sessionId)
    if (!session) throw new Error('会话尚未就绪，请稍后再选择项目目录')
    const ws = norm(workspacePath)
    if (!existsDir(ws)) throw new Error(`工作区目录不存在：${ws}`)
    const registered = ctx.workspaceRegistry?.list?.()
    if (Array.isArray(registered) && !registered.some(workspace => samePath(workspace.path, ws))) {
      throw new Error('只能选择 DSH 已注册的工作区')
    }
    let project
    if (projectId) {
      project = state.projects[projectId]
      if (!project) throw new Error('项目不存在')
      if (!samePath(project.workspacePath, ws)) throw new Error('只能选择当前工作区内的项目')
      if (!projectDirValid(project)) throw new Error(`项目目录已失效：${project.path}`)
      project.dirBirthtimeMs = dirBirthtime(project.path)
    } else if (dirPath) {
      const target = norm(dirPath)
      if (!existsDir(target)) throw new Error(`目录不存在：${target}`)
      if (!isInside(ws, target) || samePath(ws, target)) throw new Error('只能选择当前工作区下的已有子目录')
      const relative = path.relative(ws, target)
      if (relative.includes(path.sep)) throw new Error('只能选择当前工作区的直接子目录')
      project = Object.values(state.projects).find(item => samePath(item.path, target) && samePath(item.workspacePath, ws))
      if (!project) {
        const now = new Date().toISOString()
        project = {
          id: crypto.randomUUID(),
          name: path.basename(target),
          path: target,
          workspacePath: ws,
          dirBirthtimeMs: dirBirthtime(target),
          createdAt: now,
          updatedAt: now,
        }
        state.projects[project.id] = project
      } else {
        project.dirBirthtimeMs = dirBirthtime(target)
      }
    } else {
      throw new Error('缺少项目或目录')
    }
    if (agent) await ctx.workingDirectory.set(agent, project.path)
    state.bindings[sessionId] = project.id
    saveState(state)
    return project
  }

  async function renameProject(projectId, rawName) {
    const project = state.projects[projectId]
    if (!project) throw new Error('项目不存在')
    const name = sanitizeDirName(rawName)
    if (!name) throw new Error('项目名无效')
    if (name === project.name) return project
    const oldPath = project.path
    const newPath = path.join(project.workspacePath, name)
    if (!projectDirValid(project)) throw new Error(`项目目录已失效：${oldPath}`)
    if (fs.existsSync(newPath)) throw new Error(`目标目录已存在：${newPath}`)
    fs.renameSync(oldPath, newPath)
    project.path = newPath
    project.name = name
    project.updatedAt = new Date().toISOString()
    for (const [sessionId, boundId] of Object.entries(state.bindings)) {
      if (boundId !== project.id) continue
      const agent = getAgent(sessionId)
      if (!agent) continue
      try { await ctx.workingDirectory.set(agent, newPath) } catch {}
    }
    saveState(state)
    return project
  }

  function structuredTargets(toolName, args, cwd) {
    if (!args || typeof args !== 'object') return []
    if (toolName === 'write' || toolName === 'edit' || toolName === 'str_replace_editor' || toolName === 'notebook_edit') {
      if (typeof args.file_path === 'string') return [resolveFrom(cwd, args.file_path)]
      if (typeof args.path === 'string') return [resolveFrom(cwd, args.path)]
      return []
    }
    if (toolName === 'apply_patch' && typeof args.input === 'string') {
      const out = []
      for (const line of args.input.split(/\r?\n/)) {
        const match = /^\*\*\* (?:Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/.exec(line)
        if (match) out.push(resolveFrom(cwd, match[1]))
      }
      return out
    }
    return []
  }

  function shellClearlyWrites(command) {
    const cmd = String(command ?? '').trim()
    if (!cmd) return false
    if (/(?<![=<>-])>{1,2}(?![=&])/.test(cmd)) return true
    if (/(?:^|\s)-(?:OutFile|FilePath)\b/i.test(cmd)) return true
    const writeIndicator = /\b(New-Item|Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item|Rename-Item|Clear-Content|Tee-Object|mkdir|New-ItemProperty|Set-ItemProperty|Set-Item|Expand-Archive|Compress-Archive)\b|\bgit\s+(?:add|commit|push|pull|clone|checkout|switch|reset|clean|apply|merge|rebase|init|rm|mv|restore)\b/i
    return writeIndicator.test(cmd)
  }

  function shellLikelyWrites(command) {
    const cmd = String(command ?? '').trim()
    if (!cmd) return false
    if (shellClearlyWrites(cmd)) return true
    const readOnly = /^(?:Get-|Test-Path\b|Test-|Resolve-Path\b|Resolve-|Join-Path\b|Split-Path\b|Select-|Where-Object\b|Sort-Object\b|Group-Object\b|Measure-Object\b|Format-|Out-String\b|Out-Host\b|Out-Null\b|ConvertTo-|ConvertFrom-|Write-Output\b|Write-Host\b|echo\b|Invoke-RestMethod\b|Invoke-WebRequest\b|ls\b|dir\b|pwd\b|cd\b|Set-Location\b|cat\b|type\b|head\b|tail\b|grep\b|rg\b|findstr\b|stat\b|whoami\b|hostname\b|ipconfig\b|tasklist\b|curl(?:\.exe)?\s+(?:-[A-Za-z]+\s+)*(-I|--head)\b|git\s+(?:-C\s+(?:"[^"]+"|'[^']+'|\S+)\s+)?(?:status|log|diff|show|branch|remote|rev-parse)\b|node\s+--version\b|npm\s+--version\b|pnpm\s+--version\b|python\s+--version\b|["'$]|@?\{|\()/i
    const normalized = cmd.replace(/\|\|/g, ' ; ')
    const segments = normalized.split(/[;\n]|&&|\|/).map(part => part.trim()).filter(Boolean)
    for (const segment of segments) {
      let candidate = segment.replace(/^\$\w+\s*=\s*/, '').trim()
      if (readOnly.test(candidate)) continue
      if (/^["']/.test(candidate)) continue
      if (/^\(/.test(candidate)) {
        candidate = candidate.replace(/^\(+/, '')
        if (readOnly.test(candidate)) continue
      }
      return true
    }
    return false
  }

  function shellOutsideAbsolutePath(command, projectDir) {
    const text = String(command ?? '')
    const matches = text.match(/(?<![A-Za-z0-9_])[A-Za-z]:[\\/][^\s'";|&)]*/g) || []
    for (const match of matches) {
      if (match.length < 3) continue
      const target = norm(match)
      if (!isInside(projectDir, target)) return target
    }
    return null
  }

  function classify(exec) {
    const name = exec.name
    if (WRITE_TOOLS.has(name)) return { write: true, structured: true }
    if (SHELL_TOOLS.has(name)) return { write: true, shell: true }
    if (EXTRA_WRITE_TOOLS.has(name) || (EXTRA_WRITE_NAME.test(name) && EXTRA_WRITE_VERB.test(name))) {
      return { write: true, extra: true }
    }
    return { write: false }
  }

  function extraTargets(args, cwd) {
    if (!args || typeof args !== 'object') return []
    const out = []
    const visit = (value, depth) => {
      if (!value || typeof value !== 'object' || depth > 2) return
      for (const [key, item] of Object.entries(value)) {
        if (typeof item === 'string' && EXTRA_OUTPUT_KEYS.has(key) && item.trim()) {
          out.push(resolveFrom(cwd, item.trim()))
        } else if (item && typeof item === 'object' && !Array.isArray(item)) {
          visit(item, depth + 1)
        }
      }
    }
    visit(args, 0)
    return out
  }

  function validationFailure(project, target, createdNow) {
    return {
      kind: 'deny',
      reason: createdNow
        ? `已创建项目目录 ${project.path}。请在该目录内写文件（使用相对路径或基于新工作目录的路径）后重试。`
        : `交付文件必须写入项目目录 ${project.path}，当前目标在目录外：${target}`,
    }
  }

  function validateWrite(exec, kind, session, project, createdNow) {
    const cwd = ctx.workingDirectory.get(session)
    if (kind.shell) {
      const args = exec.arguments && typeof exec.arguments === 'object' ? exec.arguments : {}
      const command = typeof args.command === 'string' ? args.command : ''
      if (typeof args.workdir === 'string' && args.workdir.trim()) {
        const workdir = resolveFrom(project.path, args.workdir)
        if (!isInside(project.path, workdir)) {
          return { kind: 'deny', reason: `工作目录必须在项目目录 ${project.path} 内：${workdir}` }
        }
      }
      if (shellClearlyWrites(command)) {
        if (/(?:^|[\s"'=(,:])(?:\.\.[\\/]|~[\\/])/.test(command)) {
          return { kind: 'deny', reason: `写入命令不能通过相对上级目录或用户目录写到项目目录之外。项目目录：${project.path}` }
        }
        const outside = shellOutsideAbsolutePath(command, project.path)
        if (outside) {
          return {
            kind: 'deny',
            reason: createdNow
              ? `已创建项目目录 ${project.path}。写入命令包含项目目录外的绝对路径：${outside}`
              : `写入命令包含项目目录外的绝对路径：${outside}。项目目录：${project.path}`,
          }
        }
      }
      return null
    }
    const targets = kind.structured
      ? structuredTargets(exec.name, exec.arguments, cwd)
      : extraTargets(exec.arguments, cwd)
    for (const target of targets) {
      if (!isInside(project.path, target)) return validationFailure(project, target, createdNow)
    }
    return null
  }

  const chains = new Map()
  function serialize(key, task) {
    const previous = chains.get(key) || Promise.resolve()
    const run = previous.then(task, task)
    const tail = run.then(() => undefined, () => undefined)
    chains.set(key, tail)
    tail.then(() => {
      if (chains.get(key) === tail) chains.delete(key)
    })
    return run
  }

  async function beforeToolCall(exec) {
    if (!exec.agent) return null
    const session = getSession(exec.agent.id)
    if (!session) return null
    const agent = getAgent(exec.agent.id) || exec.agent
    const kind = classify(exec)
    let project = effectiveProject(session)

    if (project) {
      if (!projectDirValid(project)) {
        if (!kind.write) return null
        return {
          kind: 'deny',
          reason: `项目目录已失效：${project.path}。请使用 /dir 或输入框上方的项目选择器重新选择已有项目目录。`,
        }
      }
      // Keep every tool, including read-only ones, inside the bound project
      // directory; this also repairs a cold session after the project was renamed.
      if (!samePath(ctx.workingDirectory.get(session), project.path)) {
        try {
          await ctx.workingDirectory.set(agent, project.path, exec.signal)
        } catch (error) {
          if (!kind.write) return null
          return { kind: 'deny', reason: `无法切换到项目目录 ${project.path}：${error?.message || error}` }
        }
      }
      if (!kind.write) return null
      return validateWrite(exec, kind, session, project, false)
    }

    if (!kind.write) return null
    if (kind.shell) {
      const args = exec.arguments && typeof exec.arguments === 'object' ? exec.arguments : {}
      const command = typeof args.command === 'string' ? args.command : ''
      if (!shellLikelyWrites(command)) return null
    }

    // A subagent's first write binds the top-level conversation's project,
    // so the project appears once and every member shares its deliverable directory.
    const root = rootSessionOf(session)
    const rootAgent = getAgent(root.id) || (root.id === session.id ? agent : undefined)
    if (!rootAgent) {
      return { kind: 'deny', reason: '无法创建项目目录：找不到会话对应的 Agent。' }
    }
    const ws = workspaceForSession(root)
    const rootCwd = ctx.workingDirectory.get(root)
    const workspaceRoot = ws ? ws.path : rootCwd
    const relativeRoot = ws ? path.relative(ws.path, rootCwd) : ''
    let createdNow = false
    if (ws && existsDir(rootCwd) && !samePath(rootCwd, ws.path) && isInside(ws.path, rootCwd)
      && relativeRoot !== '' && !relativeRoot.includes(path.sep)) {
      // The session already works inside an existing task directory (for example
      // after the plugin state was lost); adopt it instead of nesting a new project.
      project = adoptProject(root, rootCwd, ws.path)
    } else {
      project = await createProjectForSession(root, rootAgent, workspaceRoot, exec.signal)
      createdNow = true
    }
    if (!existsDir(project.path)) {
      return { kind: 'deny', reason: `项目目录已失效：${project.path}。` }
    }
    const currentCwd = ctx.workingDirectory.get(session)
    if (!samePath(currentCwd, project.path)) {
      try {
        await ctx.workingDirectory.set(agent, project.path, exec.signal)
      } catch (error) {
        return { kind: 'deny', reason: `无法切换到项目目录 ${project.path}：${error?.message || error}` }
      }
    }
    return validateWrite(exec, kind, session, project, createdNow)
  }

  // Refresh the working directory of a resumed session as soon as its Agent starts.
  ctx.on('agent/created', async (payload) => {
    try {
      const agent = payload?.agent
      if (!agent) return
      const session = getSession(agent.id)
      if (!session) return
      const project = effectiveProject(session)
      if (!project || !projectDirValid(project)) return
      if (!samePath(ctx.workingDirectory.get(session), project.path)) {
        await ctx.workingDirectory.set(agent, project.path)
      }
    } catch (error) {
      console.warn('[deliverable-projects] failed to restore project working directory:', error?.message || error)
    }
  })

  // Give every automatically titled conversation the same MMDD- prefix as a
  // project directory, even when it never produces a file. The rename is
  // deferred out of the session/event observer because renaming appends
  // another session/title event (with the user source, which pins the title).
  const titlePrefixTimers = new Map()
  const fallbackTitleTimers = new Map()
  const titleProviderPending = new Set()

  function titleSnapshotOf(session) {
    try { return ctx.sessionTitle.get(session) } catch { return undefined }
  }

  function clearTimerFor(map, id) {
    const timer = map.get(id)
    if (timer) {
      clearTimeout(timer)
      map.delete(id)
    }
  }

  function scheduleTitlePrefix(session) {
    const id = session.id
    clearTimerFor(titlePrefixTimers, id)
    const timer = setTimeout(() => {
      titlePrefixTimers.delete(id)
      try {
        if (ctx.sessions.get(id) !== session) return
        if (session.header?.origin === 'subagent' || session.header?.origin === 'side') return
        const snapshot = titleSnapshotOf(session)
        if (!snapshot || snapshot.source?.kind === 'user') return
        const title = String(snapshot.title || '').trim()
        if (!title || parseDatedTitle(title)) return
        const dated = `${sessionStamp(session, snapshot.updatedAt)}-${sanitizeSubject(title, 36)}`
        if (dated !== title) ctx.sessionTitle.rename(session, dated)
      } catch (error) {
        console.warn('[deliverable-projects] title prefix failed:', error?.message || error)
      }
    }, 0)
    titlePrefixTimers.set(id, timer)
  }

  function scheduleFallbackTitlePrefix(session, delay) {
    const id = session.id
    clearTimerFor(fallbackTitleTimers, id)
    const timer = setTimeout(() => {
      fallbackTitleTimers.delete(id)
      try {
        if (ctx.sessions.get(id) !== session) return
        if (session.header?.origin === 'subagent' || session.header?.origin === 'side') return
        const snapshot = titleSnapshotOf(session)
        if (!snapshot || snapshot.source?.kind !== 'fallback') return
        const title = String(snapshot.title || '').trim()
        if (!title || parseDatedTitle(title)) return
        titleProviderPending.delete(id)
        scheduleTitlePrefix(session)
      } catch (error) {
        console.warn('[deliverable-projects] fallback title prefix failed:', error?.message || error)
      }
    }, delay)
    fallbackTitleTimers.set(id, timer)
  }

  ctx.on('session/event', (session, event) => {
    if (!session || !event) return
    if (session.header?.origin === 'subagent' || session.header?.origin === 'side') return
    const id = session.id
    if (event.type === 'session/title-llm-request') {
      titleProviderPending.add(id)
      clearTimerFor(fallbackTitleTimers, id)
      const snapshot = titleSnapshotOf(session)
      if (snapshot?.source?.kind === 'fallback') scheduleFallbackTitlePrefix(session, 12000)
      return
    }
    if (event.type !== 'session/title') return
    const source = event.data?.source?.kind
    const title = String(event.data?.title || '').trim()
    if (source === 'user') {
      titleProviderPending.delete(id)
      clearTimerFor(fallbackTitleTimers, id)
      clearTimerFor(titlePrefixTimers, id)
      return
    }
    if (source === 'provider') {
      titleProviderPending.delete(id)
      clearTimerFor(fallbackTitleTimers, id)
      if (title && !parseDatedTitle(title)) scheduleTitlePrefix(session)
      return
    }
    if (source === 'fallback') {
      if (!title || parseDatedTitle(title)) return
      scheduleFallbackTitlePrefix(session, titleProviderPending.has(id) ? 12000 : 1500)
    }
  })

  ctx.on('session/disposed', (session) => {
    const id = session?.id
    if (!id) return
    clearTimerFor(titlePrefixTimers, id)
    clearTimerFor(fallbackTitleTimers, id)
    titleProviderPending.delete(id)
  })

  // Tool policy: create/bind the project before the first write, then confine writes.
  ctx.on('tools/pre-execute', async (exec, next) => {
    try {
      if (exec.agent) {
        const session = getSession(exec.agent.id)
        if (session) {
          const root = rootSessionOf(session)
          const decision = await serialize(root.id || session.id, () => beforeToolCall(exec))
          if (decision) return decision
        }
      }
    } catch (error) {
      return { kind: 'deny', reason: `交付目录插件无法完成项目绑定：${error?.message || error}` }
    }
    return next()
  })

  // /dir command: bind the current conversation to an existing project directory.
  ctx.effect(() => ctx.commands.register({
    name: 'dir',
    description: '把当前会话绑定到工作区下的已有项目交付目录；留空列出当前工作区的项目',
    input: { hint: '项目或目录名（留空列出）' },
    async handler(invocation) {
      try {
        const session = getSession(invocation.agent.id)
        if (!session) return { kind: 'error', text: '找不到当前会话' }
        const existing = effectiveProject(session)
        const workspacePath = existing
          ? existing.workspacePath
          : (workspaceForSession(session)?.path || ctx.workingDirectory.get(session))
        const raw = String(invocation.rawInput ?? '').trim()
        const projects = Object.values(state.projects).filter(p => samePath(p.workspacePath, workspacePath))
        if (!raw) {
          let dirs = []
          try {
            dirs = fs.readdirSync(workspacePath, { withFileTypes: true })
              .filter(e => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
              .map(e => e.name)
          } catch {}
          const lines = [
            `当前工作区：${workspacePath}`,
            '已有项目：',
            ...(projects.length ? projects.map(p => `- ${p.name}${projectDirValid(p) ? '' : '（目录已失效）'}`) : ['- （无）']),
            '工作区目录：',
            ...(dirs.length ? dirs.map(d => `- ${d}`) : ['- （无）']),
            '用法：/dir <项目名或目录名>',
          ]
          return { kind: 'success', text: lines.join('\n') }
        }
        const exactProject = projects.find(p => p.name.toLowerCase() === raw.toLowerCase() || p.id === raw)
        if (exactProject) {
          const project = await bindExisting(invocation.agent.id, workspacePath, { projectId: exactProject.id })
          return { kind: 'success', text: `已绑定项目：${project.name}\n目录：${project.path}` }
        }
        const dirName = raw.replace(/^[\\/]+|[\\/]+$/g, '')
        const dirPath = path.join(workspacePath, dirName)
        if (existsDir(dirPath) && !path.relative(workspacePath, dirPath).includes(path.sep)) {
          const project = await bindExisting(invocation.agent.id, workspacePath, { dirPath })
          return { kind: 'success', text: `已绑定项目：${project.name}\n目录：${project.path}` }
        }
        return { kind: 'error', text: `当前工作区下没有匹配的项目或目录：${raw}` }
      } catch (error) {
        return { kind: 'error', text: String(error?.message || error) }
      }
    },
  }))

  // HTTP bridge for the client UI. Same-origin only and anonymous, so no cookie/token handling is needed.
  function corsAllowed(req) {
    const origin = req.headers.origin
    const secFetchSite = req.headers['sec-fetch-site']
    if (typeof secFetchSite === 'string' && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false
    if (origin) {
      try {
        const host = req.headers.host
        if (typeof host !== 'string' || new URL(origin).host !== host) return false
      } catch {
        return false
      }
    }
    return true
  }

  function sendJson(res, status, value) {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    })
    res.end(JSON.stringify(value))
  }

  async function readJson(req) {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > MAX_BODY) throw new Error('请求体过大')
      chunks.push(chunk)
    }
    const raw = Buffer.concat(chunks).toString('utf8')
    return raw ? JSON.parse(raw) : {}
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/state`,
    auth: 'anonymous',
    handler(req, res) {
      if (!corsAllowed(req)) return sendJson(res, 403, { ok: false, error: 'origin not allowed' })
      try {
        const url = new URL(req.url || '/', 'http://dsh.local')
        let workspacePath = url.searchParams.get('workspace') || undefined
        if (workspacePath) {
          const registered = ctx.workspaceRegistry?.list?.()
          if (Array.isArray(registered) && !registered.some(workspace => samePath(workspace.path, workspacePath))) {
            workspacePath = undefined
          }
        }
        sendJson(res, 200, listState(state, workspacePath))
      } catch (error) {
        sendJson(res, 500, { ok: false, error: String(error?.message || error) })
      }
    },
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/bind`,
    auth: 'anonymous',
    async handler(req, res) {
      if (!corsAllowed(req)) return sendJson(res, 403, { ok: false, error: 'origin not allowed' })
      try {
        const body = await readJson(req)
        const project = await bindExisting(body.sessionId, body.workspacePath, {
          projectId: body.projectId,
          dirPath: body.dirPath,
        })
        sendJson(res, 200, { ok: true, project, state: listState(state) })
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message || error) })
      }
    },
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/rename-project`,
    auth: 'anonymous',
    async handler(req, res) {
      if (!corsAllowed(req)) return sendJson(res, 403, { ok: false, error: 'origin not allowed' })
      try {
        const body = await readJson(req)
        const project = await renameProject(body.projectId, body.name)
        sendJson(res, 200, { ok: true, project, state: listState(state) })
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message || error) })
      }
    },
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/unbind`,
    auth: 'anonymous',
    async handler(req, res) {
      if (!corsAllowed(req)) return sendJson(res, 403, { ok: false, error: 'origin not allowed' })
      try {
        const body = await readJson(req)
        if (typeof body.sessionId !== 'string' || !body.sessionId) throw new Error('缺少会话 ID')
        if (state.bindings[body.sessionId]) {
          delete state.bindings[body.sessionId]
          saveState(state)
        }
        sendJson(res, 200, { ok: true, state: listState(state) })
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message || error) })
      }
    },
  }))

  // Keep a small reference for debugging only; never used as the source of truth.
  api.state = state
  ctx.effect(() => () => {}, 'deliverable-projects: lifecycle')
}

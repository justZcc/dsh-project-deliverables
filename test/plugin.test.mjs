import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { apply } from '../index.js'

function stamp(date = new Date()) {
  return `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
}

function createHarness(options = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'dshdp-test-'))
  const home = path.join(base, 'home')
  const workspace = path.join(base, 'workspace')
  fs.mkdirSync(workspace, { recursive: true })
  process.env.DSH_HOME = home
  const sessions = new Map()
  const agents = new Map()
  const workingDir = new Map()
  const titles = new Map()
  const titleSources = new Map()
  const listeners = new Map()
  const commands = new Map()
  const routes = new Map()
  const llmCalls = []
  const registeredWorkspaces = [{ id: 'ws-1', path: workspace, sessionIds: [] }]
  let titleText = options.titleText || '测试主题'
  let failLlm = Boolean(options.failLlm)

  const ctx = {
    sessions: { get: (id) => sessions.get(id) },
    agents: { get: (id) => agents.get(id) },
    workingDirectory: {
      get: (session) => workingDir.get(session.id),
      set: async (agent, dir) => {
        if (!fs.existsSync(dir)) throw new Error(`directory does not exist: ${dir}`)
        workingDir.set(agent.id, dir)
        return dir
      },
    },
    sessionTitle: {
      get: (session) => (titles.has(session.id)
        ? { title: titles.get(session.id), source: { kind: titleSources.get(session.id) || 'provider' }, updatedAt: Date.now() }
        : undefined),
      rename: (session, title) => {
        titles.set(session.id, title)
        titleSources.set(session.id, 'user')
        return { title, source: { kind: 'user' } }
      },
    },
    commands: {
      register: (definition) => {
        commands.set(definition.name, definition)
        return () => { commands.delete(definition.name) }
      },
    },
    webServer: {
      register: (route) => {
        routes.set(route.path, route)
        return () => { routes.delete(route.path) }
      },
    },
    workspaceRegistry: {
      list: () => registeredWorkspaces,
    },
    llm: {
      prepareCall: async (request) => {
        if (failLlm) throw new Error('llm unavailable')
        return {
          config: { ...request },
          stream: async function* (requestOptions) {
            llmCalls.push(requestOptions)
            yield { type: 'text-delta', text: titleText }
            yield { type: 'finish', reason: { kind: 'stop' } }
          },
        }
      },
    },
    get(name) {
      if (name === 'llm') return this.llm
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'fake-model' }) }
      return undefined
    },
    on(event, listener) {
      if (!listeners.has(event)) listeners.set(event, [])
      listeners.get(event).push(listener)
      return () => {}
    },
    effect(fn) {
      return fn()
    },
  }

  function addSession(id, sessionOptions = {}) {
    const header = {
      cwd: sessionOptions.headerCwd || workspace,
      createdAt: sessionOptions.createdAt || Date.now(),
    }
    if (sessionOptions.parentSession) {
      header.parentSession = sessionOptions.parentSession
      if (sessionOptions.origin !== null) header.origin = sessionOptions.origin || 'subagent'
    }
    const session = {
      id,
      header,
      deriveMessages: () => sessionOptions.messages || [{ role: 'user', content: [{ type: 'text', text: '帮我做一个测试项目' }] }],
      requestHeader: () => ({ config: { provider: 'fake', model: 'fake-model' } }),
      snapshotEvents: () => [],
    }
    sessions.set(id, session)
    agents.set(id, { id })
    workingDir.set(id, sessionOptions.cwd || workspace)
    return session
  }

  apply(ctx, {})
  const hooks = listeners.get('tools/pre-execute') || []

  async function tool(name, args, sessionId) {
    const exec = { name, arguments: args, agent: { id: sessionId }, signal: new AbortController().signal }
    let index = 0
    const next = async () => {
      index += 1
      if (index < hooks.length) return hooks[index - 1](exec, next)
      return { kind: 'allow' }
    }
    return hooks[0](exec, next)
  }

  async function http(method, pathname, body) {
    const routeName = pathname.split('?')[0]
    const route = routes.get(`/dsh-deliverable-projects/${routeName}`)
    assert.ok(route, `missing route ${pathname}`)
    const req = new PassThrough()
    req.url = `/dsh-deliverable-projects/${pathname}`
    req.method = method
    req.headers = {}
    const reqPromise = new Promise((resolve) => {
      let status = 0
      let text = ''
      const res = {
        writeHead(code) { status = code },
        end(chunk) { text = String(chunk ?? ''); resolve({ status, body: text ? JSON.parse(text) : null }) },
      }
      route.handler(req, res)
    })
    if (method === 'POST') req.end(JSON.stringify(body ?? {}))
    else req.end()
    return reqPromise
  }

  async function command(name, agentId, rawInput) {
    const definition = commands.get(name)
    assert.ok(definition, `missing command ${name}`)
    return definition.handler({ agent: { id: agentId }, rawInput })
  }

  async function emit(event, ...args) {
    for (const listener of listeners.get(event) || []) await listener(...args)
  }

  function projectDirOf(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name))
  }

  function hasDir(dir, name) {
    return fs.existsSync(path.join(dir, name))
  }

  return {
    base, home, workspace, ctx, addSession, tool, http, command, emit, projectDirOf, hasDir,
    sessions, agents, workingDir, titles, titleSources, commands, routes, llmCalls,
    registeredWorkspaces,
    setTitleText(value) { titleText = value },
    setFailLlm(value) { failLlm = value },
    setTitle(id, title, source = 'provider') {
      titles.set(id, title)
      titleSources.set(id, source)
    },
  }
}

const tests = []
function test(name, fn) { tests.push([name, fn]) }

test('首次相对路径写入：生成 MMDD 主题、建目录、设标题、切工作目录、存内部状态', async () => {
  const h = createHarness({ titleText: '测试主题' })
  h.addSession('s-root')
  const result = await h.tool('write', { file_path: 'docs/plan.md' }, 's-root')
  assert.equal(result.kind, 'allow')
  const projectDirs = h.projectDirOf(h.workspace)
  assert.equal(projectDirs.length, 1)
  const projectDir = projectDirs[0]
  const dirName = path.basename(projectDir)
  assert.ok(dirName.startsWith(`${stamp()}-`), `unexpected dir name ${dirName}`)
  assert.match(dirName, /测试主题/)
  assert.equal(h.workingDir.get('s-root'), projectDir)
  assert.equal(h.titles.get('s-root'), dirName)
  assert.equal(h.llmCalls.length, 1)
  assert.equal(h.llmCalls[0].sessionId, 's-root')
  const stateFile = path.join(h.home, 'data', 'deliverable-projects', 'state.json')
  assert.ok(fs.existsSync(stateFile), 'state file should be in DSH_HOME data dir')
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  const projects = Object.values(state.projects)
  assert.equal(projects.length, 1)
  assert.equal(projects[0].path, projectDir)
  assert.equal(projects[0].workspacePath, h.workspace)
  assert.equal(state.bindings['s-root'], projects[0].id)
})

test('已绑定后：目录内外都可写（由 DSH 权限约束），目录失效仍被拒绝', async () => {
  const h = createHarness({ titleText: '守卫测试' })
  h.addSession('s-guard')
  await h.tool('write', { file_path: 'docs/a.md' }, 's-guard')
  const projectDir = h.workingDir.get('s-guard')
  assert.equal((await h.tool('write', { file_path: 'docs/a.md' }, 's-guard')).kind, 'allow')
  assert.equal((await h.tool('write', { file_path: path.join(projectDir, 'docs', 'b.md') }, 's-guard')).kind, 'allow')
  const outside = await h.tool('write', { file_path: path.join(h.workspace, 'outside.md') }, 's-guard')
  assert.equal(outside.kind, 'allow')
  const patchOutside = await h.tool('apply_patch', { input: `*** Begin Patch\n*** Add File: ../evil.md\n+x\n*** End Patch` }, 's-guard')
  assert.equal(patchOutside.kind, 'allow')
  fs.rmSync(projectDir, { recursive: true, force: true })
  const stale = await h.tool('write', { file_path: 'docs/c.md' }, 's-guard')
  assert.equal(stale.kind, 'deny')
  assert.match(stale.reason, /已失效/)
})

test('未绑定会话首次写入工作区外绝对路径：视为外部操作，不建项目', async () => {
  const h = createHarness({ titleText: '绝对路径测试' })
  h.addSession('s-abs')
  const external = path.join(h.base, 'external', 'AGENTS.md')
  const result = await h.tool('write', { file_path: external }, 's-abs')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
  assert.equal(h.workingDir.get('s-abs'), h.workspace)
  const state = await h.http('GET', 'state')
  assert.equal(state.body.bindings['s-abs'], undefined)
  assert.equal(state.body.projects.length, 0)
  const later = await h.tool('write', { file_path: 'docs/retry.md' }, 's-abs')
  assert.equal(later.kind, 'allow')
  assert.notEqual(h.workingDir.get('s-abs'), h.workspace)
  assert.equal(h.projectDirOf(h.workspace).length, 1)
})

test('未绑定会话首次 apply_patch 写工作区外相对路径：不建项目', async () => {
  const h = createHarness({ titleText: '相对外部路径' })
  h.addSession('s-ext-patch')
  const result = await h.tool('apply_patch', {
    input: `*** Begin Patch\n*** Add File: ../AGENTS.md\n+hello\n*** End Patch`,
  }, 's-ext-patch')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
})

test('新会话通过 HTTP 绑定已有项目：不新建目录、不改会话标题、跨工作区拒绝', async () => {
  const h = createHarness({ titleText: '已有项目' })
  h.addSession('s-1')
  await h.tool('write', { file_path: 'a.md' }, 's-1')
  const projectDir = h.workingDir.get('s-1')
  const state = JSON.parse(fs.readFileSync(path.join(h.home, 'data', 'deliverable-projects', 'state.json'), 'utf8'))
  const projectId = Object.keys(state.projects)[0]
  h.addSession('s-2')
  const bound = await h.http('POST', 'bind', { sessionId: 's-2', workspacePath: h.workspace, projectId })
  assert.equal(bound.status, 200)
  assert.equal(bound.body.ok, true)
  assert.equal(h.workingDir.get('s-2'), projectDir)
  assert.equal(h.titles.get('s-2'), undefined)
  assert.equal(h.projectDirOf(h.workspace).length, 1)
  const otherWorkspace = path.join(h.base, 'workspace2')
  fs.mkdirSync(otherWorkspace)
  const cross = await h.http('POST', 'bind', { sessionId: 's-2', workspacePath: otherWorkspace, projectId })
  assert.equal(cross.status, 400)
  assert.equal(cross.body.ok, false)
})

test('选择未登记的已有目录：登记为项目并切换工作目录；/dir 命令列出与绑定', async () => {
  const h = createHarness({ titleText: '目录复用' })
  const existing = path.join(h.workspace, '1208-老项目')
  fs.mkdirSync(existing)
  h.addSession('s-3')
  const stateList = await h.http('GET', 'state?workspace=' + encodeURIComponent(h.workspace))
  assert.equal(stateList.status, 200)
  assert.ok(stateList.body.dirs.some((item) => item.name === '1208-老项目'))
  const bound = await h.http('POST', 'bind', { sessionId: 's-3', workspacePath: h.workspace, dirPath: existing })
  assert.equal(bound.status, 200)
  assert.equal(h.workingDir.get('s-3'), existing)
  const state = JSON.parse(fs.readFileSync(path.join(h.home, 'data', 'deliverable-projects', 'state.json'), 'utf8'))
  assert.ok(Object.values(state.projects).some((project) => project.path === existing))
  h.addSession('s-4')
  const listing = await h.command('dir', 's-4', '')
  assert.equal(listing.kind, 'success')
  assert.match(listing.text, /1208-老项目/)
  const chdir = await h.command('dir', 's-4', '1208-老项目')
  assert.equal(chdir.kind, 'success')
  assert.equal(h.workingDir.get('s-4'), existing)
  const missing = await h.command('dir', 's-4', '不存在项目')
  assert.equal(missing.kind, 'error')
})

test('shell 首次写入：创建项目并允许相对写入；URL 读取不误建项目', async () => {
  const h = createHarness({ titleText: 'Shell测试' })
  h.addSession('s-shell')
  const result = await h.tool('pwsh', { command: 'Set-Content -Path notes.txt -Value hi' }, 's-shell')
  assert.equal(result.kind, 'allow')
  const projectDir = h.workingDir.get('s-shell')
  assert.notEqual(projectDir, h.workspace)
  assert.ok(fs.existsSync(projectDir))
  assert.match(h.titles.get('s-shell'), /Shell测试/)
  h.addSession('s-read')
  const readOnly = await h.tool('pwsh', { command: 'Invoke-RestMethod http://127.0.0.1:61145/dsh-deliverable-projects/state' }, 's-read')
  assert.equal(readOnly.kind, 'allow')
  assert.equal(h.workingDir.get('s-read'), h.workspace)
  assert.equal(h.projectDirOf(h.workspace).length, 1)
})

test('shell 已绑定：项目外写入与外部 workdir 交由 DSH 权限约束，不再被插件拒绝', async () => {
  const h = createHarness({ titleText: 'Shell守卫' })
  h.addSession('s-shell2')
  await h.tool('pwsh', { command: 'Set-Content -Path notes.txt -Value hi' }, 's-shell2')
  const abs = await h.tool('pwsh', { command: `Set-Content -Path '${path.join(h.workspace, 'evil.txt')}' -Value x` }, 's-shell2')
  assert.equal(abs.kind, 'allow')
  const rel = await h.tool('pwsh', { command: `Set-Content -Path '..\\evil.txt' -Value x` }, 's-shell2')
  assert.equal(rel.kind, 'allow')
  const workdir = await h.tool('pwsh', { command: 'Get-ChildItem', workdir: h.workspace }, 's-shell2')
  assert.equal(workdir.kind, 'allow')
  const url = await h.tool('pwsh', { command: 'Invoke-RestMethod http://127.0.0.1:61145/dsh-deliverable-projects/state' }, 's-shell2')
  assert.equal(url.kind, 'allow')
})

test('子代理首次写入：项目绑定到顶层会话而不是子会话', async () => {
  const h = createHarness({ titleText: '子代理测试' })
  h.addSession('s-root2')
  h.addSession('s-child', { parentSession: 's-root2' })
  const result = await h.tool('write', { file_path: 'child/out.md' }, 's-child')
  assert.equal(result.kind, 'allow')
  const projectDir = h.workingDir.get('s-root2')
  assert.notEqual(projectDir, h.workspace)
  assert.equal(h.workingDir.get('s-child'), projectDir)
  assert.match(h.titles.get('s-root2'), /子代理测试/)
  assert.equal(h.titles.get('s-child'), undefined)
  const state = JSON.parse(fs.readFileSync(path.join(h.home, 'data', 'deliverable-projects', 'state.json'), 'utf8'))
  assert.ok(state.bindings['s-root2'])
  assert.equal(state.bindings['s-child'], undefined)
})

test('重命名项目目录：目录与所有绑定会话工作目录一起更新，重名拒绝', async () => {
  const h = createHarness({ titleText: '重命名测试' })
  h.addSession('s-r1')
  h.addSession('s-r2')
  await h.tool('write', { file_path: 'a.md' }, 's-r1')
  const state = JSON.parse(fs.readFileSync(path.join(h.home, 'data', 'deliverable-projects', 'state.json'), 'utf8'))
  const projectId = Object.keys(state.projects)[0]
  const oldDir = state.projects[projectId].path
  await h.http('POST', 'bind', { sessionId: 's-r2', workspacePath: h.workspace, projectId })
  fs.mkdirSync(path.join(h.workspace, '已占用'))
  const conflict = await h.http('POST', 'rename-project', { projectId, name: '已占用' })
  assert.equal(conflict.status, 400)
  const renamed = await h.http('POST', 'rename-project', { projectId, name: '新项目名' })
  assert.equal(renamed.status, 200)
  const newDir = path.join(h.workspace, '新项目名')
  assert.ok(fs.existsSync(newDir), 'renamed directory exists')
  assert.ok(!fs.existsSync(oldDir), 'old directory gone')
  assert.equal(h.workingDir.get('s-r1'), newDir)
  assert.equal(h.workingDir.get('s-r2'), newDir)
})

test('标题生成失败时回退到已有标题或首条消息摘要', async () => {
  const h = createHarness({ failLlm: true })
  h.addSession('s-fallback')
  const result = await h.tool('write', { file_path: 'a.md' }, 's-fallback')
  assert.equal(result.kind, 'allow')
  const dirName = path.basename(h.workingDir.get('s-fallback'))
  assert.ok(dirName.startsWith(`${stamp()}-`))
  assert.match(dirName, /帮我做一个测试项目/)
})

test('项目目录在一个会话失效时不影响其它状态读取；状态接口返回 valid=false', async () => {
  const h = createHarness({ titleText: '失效检测' })
  h.addSession('s-i1')
  await h.tool('write', { file_path: 'a.md' }, 's-i1')
  const projectDir = h.workingDir.get('s-i1')
  fs.rmSync(projectDir, { recursive: true, force: true })
  const stateResponse = await h.http('GET', 'state')
  assert.equal(stateResponse.body.projects[0].valid, false)
})

test('已有子目录作为会话工作目录且绑定缺失：采纳为项目，不嵌套新目录', async () => {
  const h = createHarness({ titleText: '不应使用' })
  const existing = path.join(h.workspace, '1208-已有项目')
  fs.mkdirSync(existing)
  h.addSession('s-adopt', { cwd: existing })
  const result = await h.tool('write', { file_path: 'docs/a.md' }, 's-adopt')
  assert.equal(result.kind, 'allow')
  assert.equal(h.workingDir.get('s-adopt'), existing)
  assert.equal(h.llmCalls.length, 0)
  assert.equal(h.titles.get('s-adopt'), undefined)
  const state = JSON.parse(fs.readFileSync(path.join(h.home, 'data', 'deliverable-projects', 'state.json'), 'utf8'))
  const projects = Object.values(state.projects)
  assert.equal(projects.length, 1)
  assert.equal(projects[0].path, existing)
  assert.equal(projects[0].name, '1208-已有项目')
  assert.equal(state.bindings['s-adopt'], projects[0].id)
  assert.equal(h.projectDirOf(existing).length, 0)
})

test('普通 fork 即使保留 parentSession 也按独立会话创建自己的项目', async () => {
  const h = createHarness({ titleText: '独立Fork' })
  h.addSession('s-root3')
  h.addSession('s-fork', { parentSession: 's-root3', origin: null })
  await h.tool('write', { file_path: 'root.md' }, 's-root3')
  const rootProject = h.workingDir.get('s-root3')
  const forkResult = await h.tool('write', { file_path: 'fork.md' }, 's-fork')
  assert.equal(forkResult.kind, 'allow')
  const forkProject = h.workingDir.get('s-fork')
  assert.notEqual(forkProject, rootProject)
  assert.notEqual(forkProject, h.workspace)
  assert.match(h.titles.get('s-fork'), /独立Fork/)
  assert.equal(h.projectDirOf(h.workspace).length, 2)
})

test('绑定后的只读 shell 命令含项目外绝对路径不被误拒', async () => {
  const h = createHarness({ titleText: '只读测试' })
  h.addSession('s-ro')
  await h.tool('write', { file_path: 'a.md' }, 's-ro')
  const outside = path.join(h.workspace, 'outside.txt')
  const result = await h.tool('pwsh', { command: `node -e "console.log('${outside}')"` }, 's-ro')
  assert.equal(result.kind, 'allow')
})

test('echo 等只读命令不会在未绑定会话凭空创建项目', async () => {
  const h = createHarness({ titleText: '不应使用' })
  h.addSession('s-echo')
  const result = await h.tool('pwsh', { command: 'echo hello' }, 's-echo')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
  assert.equal(h.titles.get('s-echo'), undefined)
})

test('只读 PowerShell 脚本（数组赋值/循环/网络查询）不触发项目创建', async () => {
  const h = createHarness({ titleText: '不应使用' })
  h.addSession('s-readonly-script')
  const command = `$names = @('dsh-agent-teams','dsh-team-control'); foreach ($name in $names) { try { $data = Invoke-RestMethod -Uri "https://registry.npmjs.org/$name" -TimeoutSec 30; $data | ConvertTo-Json -Depth 8 } catch { Write-Output "$name failed" } }`
  const result = await h.tool('pwsh', { command }, 's-readonly-script')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
  assert.equal(h.workingDir.get('s-readonly-script'), h.workspace)
  assert.equal(h.titles.get('s-readonly-script'), undefined)
})

test('专用写工具 pptd_write_file 首次调用也创建项目目录并切换工作目录', async () => {
  const h = createHarness({ titleText: '演示文稿项目' })
  h.addSession('s-ppt')
  const result = await h.tool('pptd_write_file', { project_path: 'deck', file_path: 'slides.pptd', content: 'a: 1' }, 's-ppt')
  assert.equal(result.kind, 'allow')
  const projectDir = h.workingDir.get('s-ppt')
  assert.notEqual(projectDir, h.workspace)
  assert.match(h.titles.get('s-ppt'), /演示文稿项目/)
  assert.equal(h.projectDirOf(h.workspace).length, 1)
})

test('专用写工具输出到工作区内绝对路径：仍创建项目且不再拦截', async () => {
  const h = createHarness({ titleText: '导出项目' })
  h.addSession('s-export')
  const outsideOutput = path.join(h.workspace, 'output')
  const result = await h.tool('pptx_master_export', { title: 'x', output_directory: outsideOutput }, 's-export')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 1)
})

test('专用写工具首次输出到工作区外：视为外部操作，不建项目', async () => {
  const h = createHarness({ titleText: '外部导出' })
  h.addSession('s-export-out')
  const outsideOutput = path.join(h.base, 'external-output')
  const result = await h.tool('pptx_master_export', { title: 'x', output_directory: outsideOutput }, 's-export-out')
  assert.equal(result.kind, 'allow')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
  assert.equal(h.workingDir.get('s-export-out'), h.workspace)
})

test('已绑定会话的任何工具调用都会把偏离的工作目录同步回项目目录', async () => {
  const h = createHarness({ titleText: '冷会话恢复' })
  h.addSession('s-cold')
  await h.tool('write', { file_path: 'a.md' }, 's-cold')
  const projectDir = h.workingDir.get('s-cold')
  h.workingDir.set('s-cold', h.workspace)
  const result = await h.tool('read', { file_path: 'a.md' }, 's-cold')
  assert.equal(result.kind, 'allow')
  assert.equal(h.workingDir.get('s-cold'), projectDir)
  h.workingDir.set('s-cold', h.workspace)
  await h.emit('agent/created', { agent: { id: 's-cold' } })
  assert.equal(h.workingDir.get('s-cold'), projectDir)
})

test('项目目录被同名新目录替换后判定为失效', async () => {
  const h = createHarness({ titleText: '同名替换' })
  h.addSession('s-replace')
  await h.tool('write', { file_path: 'a.md' }, 's-replace')
  const projectDir = h.workingDir.get('s-replace')
  await new Promise(resolve => setTimeout(resolve, 150))
  fs.rmSync(projectDir, { recursive: true, force: true })
  fs.mkdirSync(projectDir)
  const response = await h.http('GET', 'state')
  assert.equal(response.body.projects[0].valid, false)
  const blocked = await h.tool('write', { file_path: 'a.md' }, 's-replace')
  assert.equal(blocked.kind, 'deny')
})

test('带箭头函数的只读 node 命令不因 > 字符被误判为写入', async () => {
  const h = createHarness({ titleText: '箭头测试' })
  h.addSession('s-arrow')
  await h.tool('write', { file_path: 'a.md' }, 's-arrow')
  const result = await h.tool('pwsh', {
    command: `node -e "const f=(x)=>x; console.log(f('E:\\\\Harbor\\\\杂项'))"`,
  }, 's-arrow')
  assert.equal(result.kind, 'allow')
})

test('解除绑定后保留项目记录，后续首次写入仍可重新绑定', async () => {
  const h = createHarness({ titleText: '解除绑定' })
  h.addSession('s-unbind')
  await h.tool('write', { file_path: 'a.md' }, 's-unbind')
  const projectDir = h.workingDir.get('s-unbind')
  const unbound = await h.http('POST', 'unbind', { sessionId: 's-unbind' })
  assert.equal(unbound.status, 200)
  assert.equal(unbound.body.state.bindings['s-unbind'], undefined)
  assert.equal(unbound.body.state.projects.length, 1)
  const next = await h.tool('write', { file_path: 'b.md' }, 's-unbind')
  assert.equal(next.kind, 'allow')
  assert.equal(h.workingDir.get('s-unbind'), projectDir)
  const restored = await h.http('GET', 'state')
  assert.ok(restored.body.bindings['s-unbind'])
})

test('没有文件写入的会话，自动标题也会加 MMDD 前缀且不创建项目', async () => {
  const h = createHarness()
  const createdAt = new Date(2026, 11, 15, 12, 0, 0).getTime()
  h.addSession('s-chat', { createdAt })
  const session = h.sessions.get('s-chat')
  h.setTitle('s-chat', '会议纪要整理', 'provider')
  await h.emit('session/event', session, {
    type: 'session/title',
    time: Date.now(),
    data: { title: '会议纪要整理', source: { kind: 'provider' } },
  })
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(h.titles.get('s-chat'), '1215-会议纪要整理')
  assert.equal(h.titleSources.get('s-chat'), 'user')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
  assert.equal(h.workingDir.get('s-chat'), h.workspace)
  const state = await h.http('GET', 'state')
  assert.equal(state.body.bindings['s-chat'], undefined)
})

test('自动标题只有 fallback 时，延迟加 MMDD 前缀', async () => {
  const h = createHarness()
  const createdAt = new Date(2026, 11, 15, 12, 0, 0).getTime()
  h.addSession('s-chat-fallback', { createdAt })
  const session = h.sessions.get('s-chat-fallback')
  h.setTitle('s-chat-fallback', '自动摘要标题', 'fallback')
  await h.emit('session/event', session, {
    type: 'session/title',
    time: Date.now(),
    data: { title: '自动摘要标题', source: { kind: 'fallback' } },
  })
  await new Promise(resolve => setTimeout(resolve, 1600))
  assert.equal(h.titles.get('s-chat-fallback'), '1215-自动摘要标题')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
})

test('provider 标题到达后使用 provider 标题而不是 fallback', async () => {
  const h = createHarness()
  const createdAt = new Date(2026, 11, 15, 12, 0, 0).getTime()
  h.addSession('s-chat-provider', { createdAt })
  const session = h.sessions.get('s-chat-provider')
  h.setTitle('s-chat-provider', '自动摘要标题', 'fallback')
  await h.emit('session/event', session, {
    type: 'session/title',
    time: Date.now(),
    data: { title: '自动摘要标题', source: { kind: 'fallback' } },
  })
  await h.emit('session/event', session, { type: 'session/title-llm-request' })
  h.setTitle('s-chat-provider', '模型总结标题', 'provider')
  await h.emit('session/event', session, {
    type: 'session/title',
    time: Date.now(),
    data: { title: '模型总结标题', source: { kind: 'provider' } },
  })
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(h.titles.get('s-chat-provider'), '1215-模型总结标题')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
})

test('标题模型请求已发出但一直不返回时，不固定 fallback 标题', async () => {
  const h = createHarness()
  const createdAt = new Date(2026, 11, 15, 12, 0, 0).getTime()
  h.addSession('s-fallback-wait', { createdAt })
  const session = h.sessions.get('s-fallback-wait')
  h.setTitle('s-fallback-wait', '我现在的想法是这样的，我有', 'fallback')
  await h.emit('session/event', session, {
    type: 'session/title',
    time: Date.now(),
    data: { title: '我现在的想法是这样的，我有', source: { kind: 'fallback' } },
  })
  await h.emit('session/event', session, { type: 'session/title-llm-request' })
  await new Promise(resolve => setTimeout(resolve, 1700))
  assert.equal(h.titles.get('s-fallback-wait'), '我现在的想法是这样的，我有')
  assert.equal(h.titleSources.get('s-fallback-wait'), 'fallback')
  assert.equal(h.projectDirOf(h.workspace).length, 0)
})

test('首次写入项目目录沿用已有 MMDD 会话标题，不再改日期或重复生成', async () => {
  const h = createHarness({ titleText: '不应调用' })
  const createdAt = new Date(2026, 11, 15, 12, 0, 0).getTime()
  h.addSession('s-reuse-title', { createdAt })
  h.setTitle('s-reuse-title', '1215-已有主题', 'user')
  const result = await h.tool('write', { file_path: 'a.md' }, 's-reuse-title')
  assert.equal(result.kind, 'allow')
  const dirName = path.basename(h.workingDir.get('s-reuse-title'))
  assert.equal(dirName, '1215-已有主题')
  assert.equal(h.titles.get('s-reuse-title'), '1215-已有主题')
  assert.equal(h.llmCalls.length, 0)
})

let failed = 0
for (const [name, fn] of tests) {
  try {
    await fn()
    console.log(`ok - ${name}`)
  } catch (error) {
    failed += 1
    console.error(`FAIL - ${name}`)
    console.error(error)
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)

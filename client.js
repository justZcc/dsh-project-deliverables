window.__ModuleLoader__.load({
  id: 'dsh-project-deliverables',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const API = '/dsh-deliverable-projects'
    const COLLAPSED_KEY = 'dsh-deliverable-projects.sidebar.collapsed.v1'

    const div = (props, ...children) => h('div', props, ...children)
    const span = (props, ...children) => h('span', props, ...children)
    const button = (props, ...children) => h('button', props, ...children)

    // Product icon artwork copied from the DSH client icon set so the added
    // rows and chips use the same glyph shapes as the shipped sidebar.
    const ICON = {
      folderOpen: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path d="M2.55912 7.93683C2.67584 7.49906 3.0723 7.19446 3.52536 7.19446H13.6491C14.3061 7.19446 14.7846 7.81725 14.6153 8.45209L13.4411 12.856C13.3244 13.2938 12.9279 13.5984 12.4748 13.5984H2.35113C1.69411 13.5984 1.21562 12.9756 1.38489 12.3407L2.55912 7.93683Z" fill="currentColor" opacity="0.16"></path><path d="M13.6491 6.69446C14.6346 6.69453 15.3522 7.62895 15.0983 8.58118L13.9245 12.9845C13.7494 13.6412 13.1539 14.0988 12.4743 14.0988H2.35126C1.36574 14.0988 0.648153 13.1643 0.902044 12.212L2.07587 7.80774C2.25102 7.15128 2.84567 6.69455 3.52509 6.69446H13.6491ZM3.52509 7.69446C3.29865 7.69455 3.10004 7.84674 3.04169 8.06555L1.86786 12.4698C1.78345 12.7872 2.02285 13.0988 2.35126 13.0988H12.4743C12.7007 13.0988 12.8992 12.9463 12.9577 12.7277L14.1325 8.32336C14.2171 8.00598 13.9776 7.69453 13.6491 7.69446H3.52509Z" fill="currentColor"></path><path d="M4.7666 1.90137C5.13227 1.90144 5.48571 2.03525 5.75977 2.27734L7.27246 3.61328C7.36379 3.69382 7.48174 3.73828 7.60352 3.73828H12.3994C13.2276 3.73841 13.8993 4.41005 13.8994 5.23828V6.7168C13.8183 6.70327 13.735 6.69436 13.6494 6.69434H12.8994V5.23828C12.8993 4.96233 12.6754 4.73841 12.3994 4.73828H7.60352C7.23781 4.73828 6.88446 4.60438 6.61035 4.3623L5.09766 3.02637C5.00636 2.94576 4.88838 2.90144 4.7666 2.90137H2.0498C1.77366 2.90137 1.5498 3.12523 1.5498 3.40137V9.78223L0.902344 12.2119C0.648452 13.1642 1.36604 14.0986 2.35156 14.0986H2.0498C1.2214 14.0986 0.549838 13.427 0.549805 12.5986V3.40137C0.549805 2.57294 1.22138 1.90137 2.0498 1.90137H4.7666Z" fill="currentColor"></path></svg>`,
      folderClose: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M3.63501 7.66614H12.3647" stroke="currentColor"></path></svg>`,
      triangle: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path d="M5.5 4.5C5.5 4.40714 5.52586 4.31612 5.57467 4.23713C5.62349 4.15815 5.69334 4.09431 5.77639 4.05279C5.85945 4.01126 5.95242 3.99368 6.0449 4.00202C6.13738 4.01036 6.22572 4.04429 6.3 4.1L10.967 7.6C11.0291 7.64657 11.0795 7.70697 11.1142 7.77639C11.1489 7.84582 11.167 7.92238 11.167 8C11.167 8.07762 11.1489 8.15418 11.1142 8.22361C11.0795 8.29303 11.0291 8.35343 10.967 8.4L6.3 11.9C6.22572 11.9557 6.13738 11.9896 6.0449 11.998C5.95242 12.0063 5.85945 11.9887 5.77639 11.9472C5.69334 11.9057 5.62349 11.8419 5.57467 11.7629C5.52586 11.6839 5.5 11.5929 5.5 11.5V4.5Z" fill="currentColor"></path></svg>`,
      chevronDown: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 14 14" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6" stroke="currentColor"></path></svg>`,
      search: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M6.58727 11.8586C9.55061 11.8586 11.9529 9.45637 11.9529 6.49304C11.9529 3.5297 9.55061 1.12744 6.58727 1.12744C3.62394 1.12744 1.22168 3.5297 1.22168 6.49304C1.22168 9.45637 3.62394 11.8586 6.58727 11.8586Z" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M10.2991 10.3933L14.7783 14.8725" stroke="currentColor"></path></svg>`,
      sliders: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M1.5 5H8.5M11.5 5H14.5M1.5 11H4.5M7.5 11H14.5" stroke="currentColor"></path><circle vector-effect="non-scaling-stroke" cx="10" cy="5" r="1.5" stroke="currentColor"></circle><circle vector-effect="non-scaling-stroke" cx="6" cy="11" r="1.5" stroke="currentColor"></circle></svg>`,
      addFolder: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path d="M5.54492 2.06738C5.91034 2.06754 6.26318 2.20149 6.53711 2.44336L7.94043 3.68164V4.7998C7.71462 4.74105 7.50367 4.63139 7.32617 4.47461L5.87598 3.19238C5.78477 3.11185 5.66658 3.06754 5.54492 3.06738H2.94922C2.67322 3.06738 2.44946 3.29145 2.44922 3.56738V12.4326C2.44927 12.7087 2.67311 12.9326 2.94922 12.9326H12.9326C13.2086 12.9325 13.4326 12.7086 13.4326 12.4326V8.53613H14.4326V12.4326C14.4326 13.2609 13.7609 13.9325 12.9326 13.9326H2.94922C2.12083 13.9326 1.44927 13.261 1.44922 12.4326V3.56738C1.44946 2.73916 2.12094 2.06738 2.94922 2.06738H5.54492Z" fill="currentColor"></path><path vector-effect="non-scaling-stroke" d="M9.75977 4.50208H14.5509" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M12.1492 6.89758L12.1492 2.10642" stroke="currentColor"></path></svg>`,
      newChat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M2.37091 11.2501C1.58745 9.89288 1.32067 8.29835 1.61969 6.76006C1.91872 5.22177 2.76342 3.8433 3.99826 2.87846C5.2331 1.91362 6.77494 1.42737 8.33988 1.50925C9.90482 1.59113 11.3875 2.23562 12.5149 3.32406C13.6425 4.41269 14.3387 5.87206 14.4754 7.4334C14.612 8.99474 14.18 10.5529 13.2587 11.8209C12.3375 13.0888 10.9891 13.9813 9.46194 14.3337C8.18691 14.628 6.85895 14.5294 5.64989 14.0605C5.1712 13.8748 4.76962 13.4932 4.26534 13.3967C3.67413 13.2835 2.95257 13.5598 2.03794 14.3337" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M8 5V11" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M5 8H11" stroke="currentColor"></path></svg>`,
      edit: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M8.85596 2.19971H4.19971C3.09514 2.19971 2.19971 3.09514 2.19971 4.19971V11.8003C2.19971 12.9049 3.09514 13.8003 4.19971 13.8003H11.8003C12.9049 13.8003 13.8003 12.9049 13.8003 11.8003V7.89893" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M7.7849 8.23878L13.888 2.13574" stroke="currentColor"></path></svg>`,
      plus: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M8 2V14" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M2 8H14" stroke="currentColor"></path></svg>`,
      close: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M2.5 2.5L13.5 13.5" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M13.5 2.5L2.5 13.5" stroke="currentColor"></path></svg>`,
      archive: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path vector-effect="non-scaling-stroke" d="M13.5 2.5H2.5C1.94772 2.5 1.5 2.94772 1.5 3.5V4.5C1.5 5.05228 1.94772 5.5 2.5 5.5H13.5C14.0523 5.5 14.5 5.05228 14.5 4.5V3.5C14.5 2.94772 14.0523 2.5 13.5 2.5Z" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M2.5 5.5V13.5C2.5 13.7652 2.60536 14.0196 2.79289 14.2071C2.98043 14.3946 3.23478 14.5 3.5 14.5H12.5C12.7652 14.5 13.0196 14.3946 13.2071 14.2071C13.3946 14.0196 13.5 13.7652 13.5 13.5V5.5" stroke="currentColor"></path><path vector-effect="non-scaling-stroke" d="M6.5 9.5H9.5" stroke="currentColor"></path></svg>`,
      unarchive: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke-width="1"><path fill-rule="evenodd" clip-rule="evenodd" d="M15.8659 2.05975C17.2603 2.05995 18.3913 3.19096 18.3914 4.58527V5.4874C18.3914 6.02747 18.2192 6.52672 17.9303 6.93735C17.9336 6.96524 17.9388 6.99318 17.9388 7.02195V12.8884C17.9388 13.6345 17.9395 14.2379 17.8996 14.7254C17.8642 15.1593 17.7936 15.5499 17.6373 15.9141L17.5654 16.0685C17.278 16.6328 16.8405 17.1046 16.3038 17.434L16.0679 17.5661C15.66 17.7739 15.2196 17.8598 14.7237 17.9003C14.2362 17.9401 13.6327 17.9405 12.8867 17.9405H7.11122C6.36511 17.9405 5.76171 17.9401 5.27418 17.9003C4.84051 17.8649 4.44949 17.7952 4.08545 17.6391L3.93104 17.5661C3.36673 17.2785 2.89392 16.8414 2.56465 16.3044L2.43245 16.0685C2.22473 15.6608 2.13878 15.2211 2.09825 14.7254C2.05841 14.2379 2.05912 13.6345 2.05912 12.8884V7.02195C2.05912 6.99284 2.06422 6.96449 2.06758 6.93629C1.77931 6.52592 1.60858 6.02687 1.60858 5.4874V4.58527C1.60876 3.19084 2.73962 2.05975 4.1341 2.05975H15.8659ZM16.4984 7.92936C16.296 7.98169 16.0847 8.01288 15.8659 8.01291H4.1341C3.91478 8.01291 3.70246 7.98194 3.49955 7.92936V12.8884C3.49955 13.6582 3.50053 14.1927 3.53445 14.608C3.56769 15.0146 3.62923 15.244 3.71635 15.415L3.7925 15.5514C3.98339 15.8627 4.25749 16.1165 4.58464 16.2833L4.72529 16.3435C4.88095 16.3993 5.08638 16.4402 5.39158 16.4651C5.80685 16.4991 6.34138 16.5001 7.11122 16.5001H12.8867C13.6564 16.5001 14.1911 16.499 14.6063 16.4651C15.0128 16.432 15.2423 16.3703 15.4133 16.2833L15.5508 16.2061C15.8618 16.0152 16.116 15.7419 16.2827 15.415L16.3429 15.2732C16.3985 15.1177 16.4396 14.9128 16.4645 14.608C16.4985 14.1927 16.4984 13.6583 16.4984 12.8884V7.92936ZM4.1341 3.50019C3.53511 3.50019 3.0492 3.98631 3.04902 4.58527V5.4874C3.04902 6.08649 3.535 6.57248 4.1341 6.57248H15.8659C16.4648 6.57228 16.951 6.08638 16.951 5.4874V4.58527C16.9509 3.98644 16.4647 3.50038 15.8659 3.50019H4.1341Z" fill="currentColor"></path><path vector-effect="non-scaling-stroke" d="M10 14.1V10.1M7.85 12.05L10 9.9L12.15 12.05" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
    }

    function Icon({ name, size = 16, className = '' }) {
      const html = ICON[name]
      if (!html) return null
      return h('span', {
        className: `dshr-icon ${className}`.trim(),
        style: { width: size, height: size },
        'aria-hidden': 'true',
        dangerouslySetInnerHTML: { __html: html },
      })
    }

    function StateDot({ state, size }) {
      if (state === 'ongoing') {
        const edge = size || 14
        return h('span', {
          className: 'dshr-stateLoader',
          'data-state': 'ongoing',
          style: {
            width: edge,
            height: edge,
            '--dshr-state-dot-stroke': `${edge / 12}px`,
            '--dshr-state-dot-inset': `${edge / 16}px`,
          },
          'aria-hidden': 'true',
        },
          h('span', { className: 'dshr-stateLoaderTrack' }),
          h('span', { className: 'dshr-stateLoaderRotor' },
            h('span', { className: 'dshr-stateLoaderClip', 'data-side': 'left' },
              h('span', { className: 'dshr-stateLoaderArc' })),
            h('span', { className: 'dshr-stateLoaderClip', 'data-side': 'right' },
              h('span', { className: 'dshr-stateLoaderArc' }))))
      }
      const edge = size || 10
      return h('span', {
        className: 'dshr-stateDot',
        'data-state': state || 'idle',
        style: { width: edge, height: edge },
        'aria-hidden': 'true',
      })
    }

    function normPath(p) {
      const value = String(p || '').replace(/\\/g, '/').replace(/\/+$/, '')
      return /^[a-z]:\//i.test(value) || value.startsWith('//') ? value.toLowerCase() : value
    }

    function samePath(a, b) {
      return normPath(a) === normPath(b)
    }

    async function apiGetState(workspacePath) {
      const suffix = workspacePath ? `?workspace=${encodeURIComponent(workspacePath)}` : ''
      const response = await fetch(`${API}/state${suffix}`, { credentials: 'same-origin', cache: 'no-store' })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`)
      return data
    }

    async function apiPost(action, body) {
      const response = await fetch(`${API}/${action}`, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`)
      return data
    }

    function relativeTime(ts) {
      if (!ts) return ''
      const diff = Date.now() - ts
      if (diff < 60_000) return '刚刚'
      if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}分钟前`
      if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}小时前`
      if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}天前`
      const d = new Date(ts)
      return `${d.getMonth() + 1}月${d.getDate()}日`
    }

    const CSS = `
.dshr-root { position:relative; flex:1 1 auto; min-height:0; height:100%; display:flex; flex-direction:column; box-sizing:border-box; width:100%; color:var(--dsw-alias-label-primary); }
.dshr-root * { box-sizing:border-box; }
.dshr-icon { display:inline-flex; flex:none; align-items:center; justify-content:center; }
.dshr-icon svg { display:block; width:100%; height:100%; }
.dshr-sectionHeader { flex:none; display:flex; align-items:center; justify-content:space-between; gap:4px; height:36px; padding-left:var(--dsh-sidebar-row-padding); margin-bottom:0; box-sizing:border-box; border-radius:var(--dsw-radius-md); overflow:hidden; color:var(--dsw-alias-label-tertiary); }
.dshr-sectionLabel { position:relative; left:-1px; flex:none; min-width:0; overflow:hidden; white-space:nowrap; line-height:20px; font-size:13px; }
.dshr-headerActions { flex:none; display:flex; align-items:center; gap:4px; margin-right:-4px; }
.dshr-iconButton { flex:none; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border:none; border-radius:var(--dsw-radius-sm); padding:0; background:transparent; cursor:pointer; color:var(--dsw-alias-label-secondary); }
.dshr-iconButton.active { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.dshr-iconButton:focus-visible { outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset:-2px; }
@media (hover:hover) { .dshr-iconButton:hover { background:var(--dsw-alias-interactive-bg-hover); } }
.dshr-searchHeader { padding-inline:calc(var(--dsh-sidebar-paint-inset) + 1px); }
.dshr-searchField { flex:1; min-width:0; height:32px; display:flex; align-items:center; gap:0; border:0.5px solid var(--dsw-alias-border-l4); border-radius:var(--dsw-radius-md); background:transparent; color:var(--dsw-alias-label-tertiary); overflow:hidden; }
.dshr-searchField .dshr-iconButton { width:28px; height:32px; }
.dshr-searchInput { flex:1; width:0; min-width:0; margin-left:-2px; border:none; outline:none; background:transparent; font-size:13px; line-height:18px; color:var(--dsw-alias-label-primary); }
.dshr-searchInput::placeholder { color:var(--dsw-alias-label-tertiary); }
.dshr-listArea { flex:1; min-height:0; display:block; margin-left:-4px; margin-right:calc(2px - var(--dsh-sidebar-inline-padding)); padding-left:4px; padding-right:calc(var(--dsh-sidebar-inline-padding) - var(--dsh-scrollbar-width) - 2px); overflow-x:hidden; overflow-y:auto; scrollbar-gutter:stable; }
.dshr-list { padding-bottom:16px; }
.dshr-list > * + * { margin-top:2px; }
.dshr-group > * + * { margin-top:2px; }
.dshr-projectRow, .dshr-sessionRow { display:flex; align-items:center; gap:var(--dsh-sidebar-label-gap); border-radius:var(--dsw-radius-md); border-inline:var(--dsh-sidebar-paint-inset) solid transparent; background-clip:padding-box; box-sizing:border-box; padding:0 8px; padding-inline-start:calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset) + var(--dshr-indent, 0px)); cursor:pointer; -webkit-user-select:none; user-select:none; color:var(--dsw-alias-label-primary); }
.dshr-projectRow { height:32px; position:relative; }
.dshr-sessionRow { height:32px; gap:0; }
.dshr-indent { --dshr-indent:14px; }
.dshr-projectRow:focus-visible, .dshr-sessionRow:focus-visible { outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset:-2px; }
@media (hover:hover) { .dshr-projectRow:hover, .dshr-sessionRow:hover { background-color:var(--dsw-alias-interactive-bg-hover); } }
.dshr-sessionRow.selected { background-color:var(--dsw-alias-interactive-bg-hover); }
.dshr-slot { flex:none; width:16px; height:20px; display:inline-flex; align-items:center; justify-content:center; color:var(--dsw-alias-label-tertiary); }
.dshr-folder.active { color:var(--dsw-alias-state-business-primary); }
.dshr-chevron { display:none; color:var(--dsw-alias-label-caption); }
.dshr-arrow { transition:transform 150ms var(--ds-ease-in-out); }
.dshr-arrowOpen { transform:rotate(90deg); }
@media (hover:hover) { .dshr-projectRow:hover > .dshr-folder { display:none; } .dshr-projectRow:hover > .dshr-chevron { display:inline-flex; } }
.dshr-projectText { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.dshr-title { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:14px; line-height:20px; }
.dshr-sessionRow .dshr-title { flex:1; margin:0 12px 0 var(--dsh-sidebar-label-gap); }
.dshr-rowResting { flex:none; display:inline-flex; align-items:center; gap:6px; color:var(--dsw-alias-label-tertiary); }
.dshr-time { flex:none; font-size:10px; line-height:16px; color:var(--dsw-alias-label-tertiary); margin-inline-end:-1px; }
.dshr-rowActions { flex:none; display:none; align-items:center; gap:12px; }
.dshr-sessionRow .dshr-rowActions { margin-left:1px; }
@media (hover:hover) {
  .dshr-sessionRow:hover > .dshr-rowActions, .dshr-sessionRow:focus-within > .dshr-rowActions, .dshr-projectRow:hover > .dshr-rowActions { display:inline-flex; }
  .dshr-sessionRow:hover > .dshr-rowResting, .dshr-sessionRow:focus-within > .dshr-rowResting { display:none; }
}
.dshr-rowIconBtn { flex:none; display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; margin:-4px; border:none; border-radius:var(--dsw-radius-xs); padding:0; background:transparent; cursor:pointer; color:var(--dsw-alias-label-tertiary); }
.dshr-rowIconBtn:focus-visible { outline-offset:-2px; }
@media (hover:hover) { .dshr-rowIconBtn:hover { color:var(--dsw-alias-label-primary); } }
.dshr-sessionRow.archived .dshr-title { color:var(--dsw-alias-label-caption); }
.dshr-stateDot { position:relative; display:inline-block; flex:none; }
.dshr-stateDot::after { content:''; position:absolute; inset:20%; border-radius:50%; background:currentColor; }
.dshr-stateDot[data-state='done'] { color:var(--dsw-alias-state-success-primary); }
.dshr-stateDot[data-state='warning'] { color:var(--dsw-alias-state-warn-primary); }
.dshr-stateDot[data-state='error'] { color:var(--dsw-alias-state-error-primary); }
.dshr-stateDot[data-state='idle'] { color:var(--dsw-alias-state-idle-primary); }
.dshr-stateLoader { position:relative; display:inline-block; flex:none; color:var(--dsw-alias-label-tertiary); }
.dshr-stateLoaderTrack, .dshr-stateLoaderArc { position:absolute; box-sizing:border-box; border:var(--dshr-state-dot-stroke) solid currentColor; border-radius:50%; }
.dshr-stateLoaderTrack { inset:var(--dshr-state-dot-inset); opacity:0.25; }
.dshr-stateLoaderRotor { position:absolute; inset:0; animation:dshr-state-dot-rotate 1.5s linear infinite; will-change:transform; }
.dshr-stateLoaderClip { position:absolute; top:0; width:50%; height:100%; overflow:hidden; }
.dshr-stateLoaderClip[data-side='left'] { left:0; }
.dshr-stateLoaderClip[data-side='right'] { right:0; }
.dshr-stateLoaderArc { top:var(--dshr-state-dot-inset); width:calc(200% - 2 * var(--dshr-state-dot-inset)); height:calc(100% - 2 * var(--dshr-state-dot-inset)); forced-color-adjust:none; will-change:transform; }
.dshr-stateLoaderClip[data-side='left'] .dshr-stateLoaderArc { left:var(--dshr-state-dot-inset); border-color:currentColor transparent transparent currentColor; transform:rotate(81deg); animation:dshr-state-dot-breathe-left 1.5s ease-in-out infinite; }
.dshr-stateLoaderClip[data-side='right'] .dshr-stateLoaderArc { right:var(--dshr-state-dot-inset); border-color:currentColor currentColor transparent transparent; transform:rotate(-81deg); animation:dshr-state-dot-breathe-right 1.5s ease-in-out infinite; }
@keyframes dshr-state-dot-rotate { to { transform:rotate(360deg); } }
@keyframes dshr-state-dot-breathe-left { 0%, 100% { transform:rotate(99deg); } 50% { transform:rotate(62.5deg); } }
@keyframes dshr-state-dot-breathe-right { 0%, 100% { transform:rotate(-99deg); } 50% { transform:rotate(-62.5deg); } }
@media (prefers-reduced-motion: reduce) { .dshr-stateLoaderRotor, .dshr-stateLoaderClip[data-side='left'] .dshr-stateLoaderArc, .dshr-stateLoaderClip[data-side='right'] .dshr-stateLoaderArc { animation:none; will-change:auto; } }
.dshr-visuallyHidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.dshr-empty { padding:8px 8px 8px calc(var(--dsh-sidebar-row-padding) + 22px); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.dshr-notice { margin:0 8px 4px; color:var(--dsw-alias-state-error-primary); font-size:12px; line-height:18px; white-space:pre-wrap; }
.dshr-projectGroup > .dshr-projectRow .dshr-folder { color:var(--dsw-alias-label-tertiary); }
.dshr-projectGroup > .dshr-projectRow.invalid .dshr-folder { color:var(--dsw-alias-state-error-primary); }
.dshr-projectGroup .dshr-sessionRow.dshr-indent .dshr-slot { color:var(--dsw-alias-label-caption); }
.dshr-rail { align-items:center; padding-top:4px; }
.dshr-railActions { display:flex; flex-direction:column; gap:0; align-items:center; }
.dshr-railButton { width:36px; height:36px; border:none; border-radius:var(--dsw-radius-md); padding:0; background:transparent; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; color:var(--dsw-alias-label-primary); }
@media (hover:hover) { .dshr-railButton:hover { background:var(--dsw-alias-interactive-bg-hover); } }
.dshr-overlay { position:fixed; inset:0; z-index:1400; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0.18); }
.dshr-modal { width:min(360px, calc(100vw - 32px)); padding:18px 18px 14px; border-radius:var(--dsw-radius-lg); background:var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-base)); box-shadow:var(--dsw-elevation-prominent); color:var(--dsw-alias-label-primary); box-sizing:border-box; }
.dshr-modalTitle { font-size:16px; line-height:24px; font-weight:500; margin-bottom:12px; }
.dshr-modalInput { box-sizing:border-box; width:100%; height:44px; padding:7px 14px; border:0.5px solid var(--dsw-alias-border-l4); border-radius:var(--dsw-radius-lg); outline:none; background:transparent; font-size:14px; font-weight:400; line-height:22px; color:var(--dsw-alias-label-primary); }
.dshr-modalError { margin-top:8px; font-size:12px; line-height:18px; color:var(--dsw-alias-state-error-primary); }
.dshr-modalActions { display:flex; justify-content:flex-end; gap:8px; margin-top:16px; }
.dshr-btn { height:32px; padding:0 14px; border-radius:var(--dsw-radius-md); font-size:13px; line-height:20px; cursor:pointer; border:0.5px solid transparent; }
.dshr-btn.primary { background:var(--dsw-alias-state-business-primary); color:var(--dsw-alias-label-on-business, #fff); border-color:transparent; }
.dshr-btn.outline { background:transparent; color:var(--dsw-alias-label-primary); border-color:var(--dsw-alias-border-l3); }
.dshr-heroOption { position:relative; display:inline-flex; align-items:center; }
.dshr-chip { display:inline-flex; align-items:center; gap:4px; max-width:min(100%, 240px); min-height:28px; padding:0 8px; border:none; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:500; cursor:pointer; }
.dshr-chip[aria-expanded='true'] { background:var(--dsw-alias-interactive-bg-hover); }
@media (hover:hover) { .dshr-chip:not(:disabled):hover { background:var(--dsw-alias-interactive-bg-hover); } }
.dshr-chipFolder { color:var(--dsw-alias-label-primary); }
.dshr-chipLabel { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dshr-chipChevron { color:var(--dsw-alias-label-caption); }
.dshr-menu { position:absolute; right:0; bottom:calc(100% + 4px); z-index:1200; min-width:min(220px, calc(100vw - 24px)); max-width:min(340px, calc(100vw - 24px)); box-sizing:border-box; padding:4px; display:flex; flex-direction:column; border-radius:var(--dsw-radius-lg); background:var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay, #fff)); box-shadow:var(--dsw-elevation-prominent); backdrop-filter:var(--dsw-menu-backdrop-filter); color:var(--dsw-alias-label-primary); }
.dshr-menuList { display:flex; flex-direction:column; min-height:0; max-height:240px; overflow-y:auto; }
.dshr-menuItem { display:flex; align-items:center; gap:6px; width:100%; min-height:34px; padding:6px 8px; border:none; border-radius:var(--dsw-radius-md); background:transparent; cursor:pointer; font-size:13px; line-height:20px; color:var(--dsw-alias-label-primary); text-align:left; }
.dshr-menuItem:disabled { opacity:0.5; cursor:default; }
@media (hover:hover) { .dshr-menuItem:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover); } }
.dshr-menuItem:focus-visible { background:var(--dsw-alias-interactive-bg-hover); outline:none; }
.dshr-menuIcon { color:var(--dsw-alias-label-secondary); }
.dshr-menuLabel { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dshr-menuFooter { flex:none; display:flex; flex-direction:column; margin-top:3px; padding-top:3px; border-top:0.5px solid var(--dsw-alias-border-l2); }
.dshr-menuStatus { box-sizing:border-box; min-block-size:34px; display:flex; align-items:center; padding:6px 8px; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.dshr-menuStatus.error { color:var(--dsw-alias-state-error-primary); }
`

    function SidebarWorkspaces(props) {
      const {
        wide, expandSidebar, useWorkspaces, useSessions, usePanelInfo, useSessionStatus,
        openSession, startSession, renameSession, archiveSession, unarchiveSession,
        createWorkspace, pickDirectory,
      } = props
      const wsSnap = useWorkspaces(s => s)
      const sessSnap = useSessions(s => s)
      const panelActive = usePanelInfo(info => info.activePanelId !== null)
      const statusMap = useSessionStatus(s => s)
      const [projectState, setProjectState] = useState(null)
      const [loadError, setLoadError] = useState('')
      const [actionError, setActionError] = useState('')
      const [dialog, setDialog] = useState(null)
      const [query, setQuery] = useState('')
      const [searchOpen, setSearchOpen] = useState(false)
      const [showArchived, setShowArchived] = useState(false)
      const [collapsed, setCollapsed] = useState(() => {
        try { return JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '{}') || {} } catch { return {} }
      })

      useEffect(() => {
        let alive = true
        const load = async () => {
          try {
            const data = await apiGetState()
            if (alive) { setProjectState(data); setLoadError('') }
          } catch (err) {
            if (alive) setLoadError(String(err?.message || err))
          }
        }
        load()
        const timer = setInterval(load, 2000)
        window.addEventListener('focus', load)
        return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', load) }
      }, [])

      const toggle = useCallback((key) => {
        setCollapsed(prev => {
          const next = { ...prev, [key]: !prev[key] }
          try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next)) } catch {}
          return next
        })
      }, [])

      const addWorkspace = useCallback(async () => {
        setActionError('')
        try {
          const picked = await pickDirectory()
          if (!picked) return
          await createWorkspace(picked)
        } catch (err) {
          setActionError(String(err?.message || err))
        }
      }, [pickDirectory, createWorkspace])

      const wsSnapItems = wsSnap?.items || []
      const byId = sessSnap?.byId || {}
      const archivedSet = useMemo(() => new Set(wsSnap?.archivedSessionIds || []), [wsSnap])
      const projects = projectState?.projects || []
      const bindings = projectState?.bindings || {}
      const projectMap = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects])
      const q = query.trim().toLowerCase()
      const sid = (session) => session?.sessionId || session?.id

      const currentId = useMemo(() => {
        if (panelActive) return undefined
        let session = Object.values(byId).find(row => (row.retainedBy?.mainView ?? 0) > 0)
        const seen = new Set()
        let guard = 0
        while (session && (session.origin === 'subagent' || session.origin === 'side')
          && session.parentSessionId && !seen.has(sid(session)) && guard < 20) {
          seen.add(sid(session))
          const parent = byId[session.parentSessionId]
          if (!parent) break
          session = parent
          guard += 1
        }
        return sid(session)
      }, [byId, panelActive])

      const openRenameSession = (session) => {
        setDialog({
          type: 'rename-session',
          target: session,
          value: session.displayTitle || session.title || '',
          error: '',
        })
      }

      const openRenameProject = (project) => {
        setDialog({ type: 'rename-project', target: project, value: project.name, error: '' })
      }

      const submitDialog = useCallback(async () => {
        if (!dialog) return
        const value = String(dialog.value || '').trim()
        if (!value) {
          setDialog(prev => prev ? { ...prev, error: '内容不能为空' } : prev)
          return
        }
        try {
          if (dialog.type === 'rename-session') {
            await renameSession(sid(dialog.target), value)
          } else if (dialog.type === 'rename-project') {
            const data = await apiPost('rename-project', { projectId: dialog.target.id, name: value })
            if (data.state) {
              setProjectState(prev => ({ ...(prev || {}), projects: data.state.projects, bindings: data.state.bindings }))
            }
          }
          setDialog(null)
        } catch (err) {
          setDialog(prev => prev ? { ...prev, error: String(err?.message || err) } : prev)
        }
      }, [dialog, renameSession])

      const onArchive = async (session) => {
        setActionError('')
        try { await archiveSession(sid(session)) } catch (err) { setActionError(String(err?.message || err)) }
      }

      const onUnarchive = async (session) => {
        setActionError('')
        try { await unarchiveSession(sid(session)) } catch (err) { setActionError(String(err?.message || err)) }
      }

      const buildItems = (workspace) => {
        const ids = []
        for (const id of workspace.sessionIds || []) {
          const session = byId[id]
          if (!session) continue
          // Native session lists hide blank (not-yet-sent) sessions; the new
          // conversation is represented by the composer hero, not a row.
          if (session.blank === true) continue
          if (archivedSet.has(id) && !showArchived) continue
          if (q && !String(session.displayTitle || session.title || '').toLowerCase().includes(q)) continue
          ids.push(id)
        }
        const counts = new Map()
        for (const id of ids) {
          const pid = bindings[id]
          const project = pid ? projectMap.get(pid) : undefined
          if (project && samePath(project.workspacePath, workspace.path)) counts.set(pid, (counts.get(pid) || 0) + 1)
        }
        const items = []
        const seen = new Set()
        for (const id of ids) {
          const session = byId[id]
          const pid = bindings[id]
          const project = pid ? projectMap.get(pid) : undefined
          const belongs = project && samePath(project.workspacePath, workspace.path) ? project : undefined
          if (belongs && (counts.get(pid) || 0) >= 2) {
            if (seen.has(pid)) continue
            seen.add(pid)
            const members = ids.filter(otherId => bindings[otherId] === pid).map(otherId => byId[otherId]).filter(Boolean)
            items.push({ kind: 'project', project: belongs, sessions: members })
          } else {
            items.push({ kind: 'session', session, project: belongs })
          }
        }
        return items
      }

      if (!wide) {
        return div({ className: 'dshr-root dshr-rail' },
          h('style', null, CSS),
          div({ className: 'dshr-railActions' },
            button({
              className: 'dshr-railButton', title: '搜索会话', 'aria-label': '搜索会话',
              onClick: () => { expandSidebar(); setSearchOpen(true) },
            }, Icon({ name: 'search', size: 18 })),
            button({
              className: 'dshr-railButton', title: '添加工作区', 'aria-label': '添加工作区',
              onClick: addWorkspace,
            }, Icon({ name: 'addFolder', size: 18 }))))
      }

      const statusesFor = (session) => {
        const id = sid(session)
        const status = statusMap?.get?.(id)
        const pendingKind = status?.pendingInteraction?.kind
        const pending = pendingKind === 'approval' || pendingKind === 'plan-review' || pendingKind === 'question'
          ? pendingKind
          : undefined
        const running = status?.running ?? session.running === true
        const completed = status?.completionUnread === true
        const failed = status?.completionFailed === true
        const catalog = sessSnap?.projectionsBySession?.[id]?.values?.subagentCatalog
        let subagentCount = 0
        if (Array.isArray(catalog)) {
          for (const child of catalog) {
            const childId = child?.id || child?.sessionId
            if (!childId) continue
            const childStatus = statusMap?.get?.(childId)
            const childRunning = childStatus?.running ?? byId[childId]?.running === true
            if (childRunning) subagentCount += 1
          }
        }
        const subagents = subagentCount === 0
          ? undefined
          : { state: 'ongoing', label: `${subagentCount} 个子智能体运行中` }
        let pendingStatus
        if (pending === 'approval') pendingStatus = { state: 'warning', label: '等待审批', trailingLabel: '待审批' }
        else if (pending === 'plan-review') pendingStatus = { state: 'warning', label: '计划待审', trailingLabel: '计划待审' }
        else if (pending === 'question') pendingStatus = { state: 'warning', label: '等待回答', trailingLabel: '待回答' }
        const completion = failed ? { state: 'error', label: '运行出错' } : { state: 'done', label: '未读' }
        const unread = completed ? [completion] : []
        if (pendingStatus) return subagents ? [pendingStatus, subagents, ...unread] : [pendingStatus, ...unread]
        if (running) {
          const primary = { state: 'ongoing', label: '进行中' }
          return subagents ? [primary, subagents, ...unread] : [primary, ...unread]
        }
        if (subagents) return [subagents, ...unread]
        if (completed) return [completion]
        return [{ state: 'idle', label: '空闲' }]
      }

      const renderSession = (session, project, indent) => {
        const id = sid(session)
        const archived = archivedSet.has(id)
        const selected = id === currentId
        const statuses = statusesFor(session)
        const primary = statuses[0]
        const showStatus = !archived && primary.state !== 'idle'
        const title = session.displayTitle || session.title || '新会话'
        return div({
          key: `s-${id}`,
          className: `dshr-sessionRow${selected ? ' selected' : ''}${archived ? ' archived' : ''}${indent ? ' dshr-indent' : ''}`,
          title: project ? project.path : session.cwd || '',
          role: 'treeitem',
          'aria-current': selected ? 'true' : undefined,
          tabIndex: 0,
          onClick: () => openSession(id),
          onKeyDown: (event) => {
            if (event.target !== event.currentTarget) return
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              openSession(id)
            }
          },
        },
          span({ className: 'dshr-slot' },
            showStatus ? h(StateDot, { state: primary.state }) : null,
            showStatus
              ? statuses.map(status => span({ className: 'dshr-visuallyHidden', key: status.label }, status.label))
              : null),
          span({
            className: 'dshr-title',
            onDoubleClick: (event) => {
              event.stopPropagation()
              if (!session.blank) openRenameSession(session)
            },
          }, title),
          !session.blank
            ? span({ className: 'dshr-rowResting' },
              span({ className: 'dshr-time' }, primary.trailingLabel || relativeTime(session.updatedAt)))
            : null,
          !session.blank
            ? span({ className: 'dshr-rowActions', onClick: (event) => event.stopPropagation() },
              !archived
                ? button({
                  className: 'dshr-rowIconBtn', title: '重命名会话', 'aria-label': '重命名会话',
                  onClick: () => openRenameSession(session),
                }, Icon({ name: 'edit', size: 14 }))
                : null,
              archived
                ? button({
                  className: 'dshr-rowIconBtn', title: '恢复归档', 'aria-label': '恢复归档',
                  onClick: () => onUnarchive(session),
                }, Icon({ name: 'unarchive', size: 14 }))
                : button({
                  className: 'dshr-rowIconBtn', title: '归档会话', 'aria-label': '归档会话',
                  onClick: () => onArchive(session),
                }, Icon({ name: 'archive', size: 14 })))
            : null)
      }

      const renderWorkspace = (workspace) => {
        const wsKey = `ws:${workspace.workspaceId}`
        const wsCollapsed = collapsed[wsKey] === true
        const items = buildItems(workspace)
        const containsCurrent = currentId !== undefined && (workspace.sessionIds || []).includes(currentId)
        const folderActive = !wsCollapsed && containsCurrent
        return div({ key: wsKey, className: 'dshr-group' },
          div({
            className: 'dshr-projectRow',
            title: workspace.path,
            role: 'treeitem',
            'aria-expanded': !wsCollapsed,
            tabIndex: 0,
            onClick: () => toggle(wsKey),
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                toggle(wsKey)
              }
            },
          },
            span({ className: `dshr-slot dshr-folder${folderActive ? ' active' : ''}` },
              Icon({ name: wsCollapsed ? 'folderClose' : 'folderOpen' })),
            span({ className: 'dshr-slot dshr-chevron' },
              span({ className: `dshr-arrow${wsCollapsed ? '' : ' dshr-arrowOpen'}` },
                Icon({ name: 'triangle', size: 12 }))),
            span({ className: 'dshr-projectText' },
              span({ className: 'dshr-title' }, workspace.title || workspace.path)),
            span({ className: 'dshr-rowActions', onClick: (event) => event.stopPropagation() },
              button({
                className: 'dshr-rowIconBtn', title: '新建会话', 'aria-label': `在 ${workspace.title || workspace.path} 新建会话`,
                onClick: () => startSession(workspace.workspaceId),
              }, Icon({ name: 'newChat', size: 14 })))),
          wsCollapsed
            ? null
            : items.length === 0
              ? (q ? div({ className: 'dshr-empty' }, '无匹配会话') : null)
              : items.map(item => {
                if (item.kind === 'project') {
                  const pKey = `p:${item.project.id}`
                  const pCollapsed = collapsed[pKey] === true
                  const valid = item.project.valid !== false
                  return div({ key: pKey, className: 'dshr-projectGroup' },
                    div({
                      className: `dshr-projectRow dshr-indent${valid ? '' : ' invalid'}`,
                      title: item.project.path,
                      role: 'treeitem',
                      'aria-expanded': !pCollapsed,
                      tabIndex: 0,
                      onClick: () => toggle(pKey),
                      onKeyDown: (event) => {
                        if (event.target !== event.currentTarget) return
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          toggle(pKey)
                        }
                      },
                    },
                      span({ className: 'dshr-slot dshr-folder' },
                        Icon({ name: pCollapsed ? 'folderClose' : 'folderOpen' })),
                      span({ className: 'dshr-slot dshr-chevron' },
                        span({ className: `dshr-arrow${pCollapsed ? '' : ' dshr-arrowOpen'}` },
                          Icon({ name: 'triangle', size: 12 }))),
                      span({ className: 'dshr-projectText' },
                        span({ className: 'dshr-title' },
                          valid ? item.project.name : `${item.project.name}（目录失效）`)),
                      span({ className: 'dshr-rowActions', onClick: (event) => event.stopPropagation() },
                        button({
                          className: 'dshr-rowIconBtn', title: '重命名项目目录', 'aria-label': '重命名项目目录',
                          onClick: () => openRenameProject(item.project),
                        }, Icon({ name: 'edit', size: 14 })))),
                    pCollapsed ? null : item.sessions.map(member => renderSession(member, item.project, true)))
                }
                return renderSession(item.session, item.project, false)
              }))
      }

      const workspaceEntries = wsSnapItems.map(workspace => {
        const items = buildItems(workspace)
        const total = items.reduce((sum, item) => sum + (item.kind === 'project' ? item.sessions.length : 1), 0)
        return { workspace, items, total }
      })
      const visibleEntries = q ? workspaceEntries.filter(entry => entry.total > 0) : workspaceEntries

      const header = searchOpen
        ? div({ className: 'dshr-sectionHeader dshr-searchHeader' },
          div({ className: 'dshr-searchField' },
            button({
              className: 'dshr-iconButton', title: '搜索会话', 'aria-label': '搜索会话',
              onClick: () => setSearchOpen(true),
            }, Icon({ name: 'search', size: 16 })),
            h('input', {
              className: 'dshr-searchInput', autoFocus: true, value: query,
              placeholder: '搜索会话',
              onChange: event => setQuery(event.target.value),
              onKeyDown: event => { if (event.key === 'Escape') { setSearchOpen(false); setQuery('') } },
            }),
            query
              ? button({
                className: 'dshr-iconButton', title: '清空搜索', 'aria-label': '清空搜索',
                onClick: () => setQuery(''),
              }, Icon({ name: 'close', size: 14 }))
              : null))
        : div({ className: 'dshr-sectionHeader' },
          span({ className: 'dshr-sectionLabel' }, '工作区'),
          div({ className: 'dshr-headerActions' },
            button({
              className: 'dshr-iconButton', title: '搜索会话', 'aria-label': '搜索会话',
              onClick: () => setSearchOpen(true),
            }, Icon({ name: 'search', size: 16 })),
            button({
              className: `dshr-iconButton${showArchived ? ' active' : ''}`,
              title: showArchived ? '隐藏已归档会话' : '显示已归档会话',
              'aria-label': showArchived ? '隐藏已归档会话' : '显示已归档会话',
              'aria-pressed': showArchived,
              onClick: () => setShowArchived(value => !value),
            }, Icon({ name: 'sliders', size: 16 })),
            button({
              className: 'dshr-iconButton', title: '添加工作区', 'aria-label': '添加工作区',
              onClick: addWorkspace,
            }, Icon({ name: 'addFolder', size: 16 }))))

      const modal = dialog
        ? div({
          className: 'dshr-overlay',
          onMouseDown: (event) => { if (event.target === event.currentTarget) setDialog(null) },
        },
          div({ className: 'dshr-modal', role: 'dialog', 'aria-modal': 'true' },
            div({ className: 'dshr-modalTitle' },
              dialog.type === 'rename-project' ? '重命名项目目录' : '重命名会话'),
            h('input', {
              className: 'dshr-modalInput', autoFocus: true, value: dialog.value,
              placeholder: dialog.type === 'rename-project' ? '项目目录名' : '会话标题',
              onChange: event => setDialog(prev => prev ? { ...prev, value: event.target.value, error: '' } : prev),
              onKeyDown: event => {
                if (event.key === 'Enter') submitDialog()
                if (event.key === 'Escape') setDialog(null)
              },
            }),
            dialog.error ? div({ className: 'dshr-modalError', role: 'alert' }, dialog.error) : null,
            div({ className: 'dshr-modalActions' },
              button({ className: 'dshr-btn outline', type: 'button', onClick: () => setDialog(null) }, '取消'),
              button({ className: 'dshr-btn primary', type: 'button', onClick: submitDialog }, '确定'))))
        : null

      return div({ className: 'dshr-root' },
        h('style', null, CSS),
        header,
        loadError ? div({ className: 'dshr-notice', role: 'alert' }, `项目数据读取失败：${loadError}`) : null,
        actionError ? div({ className: 'dshr-notice', role: 'alert' }, actionError) : null,
        div({ className: 'dshr-listArea' },
          div({ className: 'dshr-list', role: 'tree' },
            visibleEntries.length === 0
              ? div({ className: 'dshr-empty' }, q ? '未找到匹配的会话' : '暂无工作区')
              : visibleEntries.map(entry => renderWorkspace(entry.workspace)))),
        modal)
    }

    function ProjectPicker(props) {
      const { sessionId, useSessions, useWorkspaces } = props
      const snapshot = useSessions(s => s)
      const session = snapshot?.byId?.[sessionId]
      const workspaces = useWorkspaces(s => s.items)
      const workspace = useMemo(
        () => (workspaces || []).find(ws => (ws.sessionIds || []).includes(sessionId)) || null,
        [workspaces, sessionId],
      )
      const workspacePath = workspace?.path || session?.cwd || ''
      const [projectState, setProjectState] = useState(null)
      const [loadError, setLoadError] = useState('')
      const [actionError, setActionError] = useState('')
      const [busy, setBusy] = useState(false)
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)

      useEffect(() => {
        if (!workspacePath) return undefined
        let alive = true
        const load = async () => {
          try {
            const data = await apiGetState(workspacePath)
            if (alive) { setProjectState(data); setLoadError('') }
          } catch (err) {
            if (alive) setLoadError(String(err?.message || err))
          }
        }
        load()
        const timer = setInterval(load, 3000)
        return () => { alive = false; clearInterval(timer) }
      }, [workspacePath])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
        }
        const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false) }
        document.addEventListener('mousedown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('mousedown', onPointerDown)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open])

      if (!workspacePath) return null
      if (session && session.blank === false) return null

      const projects = (projectState?.projects || []).filter(p => samePath(p.workspacePath, workspacePath))
      const bindings = projectState?.bindings || {}
      const boundId = bindings[sessionId]
      const boundProject = boundId
        ? (projectState?.projects || []).find(p => p.id === boundId)
        : null
      const registeredPaths = new Set(projects.map(p => normPath(p.path)))
      const dirs = (projectState?.dirs || []).filter(d => !registeredPaths.has(normPath(d.path)))
      const options = [
        ...projects.map(p => ({ key: `p:${p.id}`, kind: 'project', id: p.id, path: p.path, name: p.name, valid: p.valid !== false })),
        ...dirs.map(d => ({ key: `d:${d.path}`, kind: 'dir', path: d.path, name: d.name, valid: true })),
      ]

      const refresh = async () => {
        const fresh = await apiGetState(workspacePath)
        setProjectState(fresh)
        setLoadError('')
      }

      const choose = async (option) => {
        if (busy) return
        setBusy(true)
        setActionError('')
        try {
          const body = { sessionId, workspacePath }
          if (option.kind === 'project') body.projectId = option.id
          else body.dirPath = option.path
          await apiPost('bind', body)
          await refresh()
          setOpen(false)
        } catch (err) {
          setActionError(String(err?.message || err))
        } finally {
          setBusy(false)
        }
      }

      let label = '选择项目'
      if (boundProject) label = `${boundProject.name}${boundProject.valid === false ? '（目录失效）' : ''}`
      else if (boundId && !boundProject) label = '项目绑定已失效'

      return div({ className: 'dshr-heroOption', ref: rootRef },
        h('style', null, CSS),
        button({
          className: 'dshr-chip',
          type: 'button',
          title: boundProject?.path || '未选择项目：首次写入文件时将自动创建项目目录',
          'aria-label': '选择项目目录',
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          onClick: () => setOpen(value => !value),
        },
          Icon({ name: boundProject ? 'folderOpen' : 'folderClose', size: 16, className: 'dshr-chipFolder' }),
          span({ className: 'dshr-chipLabel' }, label),
          Icon({ name: 'chevronDown', size: 12, className: 'dshr-chipChevron' })),
        open
          ? div({ className: 'dshr-menu', role: 'menu' },
            div({ className: 'dshr-menuList' },
              !projectState
                ? div({ className: 'dshr-menuStatus' }, loadError ? `读取失败：${loadError}` : '加载中…')
                : options.length === 0
                  ? div({ className: 'dshr-menuStatus' }, '当前工作区暂无已有项目或目录')
                  : options.map(option => button({
                    key: option.key,
                    className: 'dshr-menuItem',
                    type: 'button',
                    role: 'menuitem',
                    title: option.path,
                    disabled: busy || !option.valid,
                    onClick: () => choose(option),
                  },
                    Icon({ name: option.kind === 'project' ? 'folderOpen' : 'folderClose', size: 16, className: 'dshr-menuIcon' }),
                    span({ className: 'dshr-menuLabel' }, option.valid ? option.name : `${option.name}（目录失效）`))),
              loadError && projectState
                ? div({ className: 'dshr-menuStatus error' }, `读取失败：${loadError}`) : null,
              actionError
                ? div({ className: 'dshr-menuStatus error', role: 'alert' }, actionError) : null))
          : null)
    }

    return {
      inject: ['slots', 'uiWorkspace', 'sessions', 'workspaces'],
      apply(ctx) {
        const actions = {
          openSession: (sessionId) => { ctx.uiWorkspace.openSession(sessionId) },
          startSession: (workspaceId) => { ctx.uiWorkspace.startSession(workspaceId) },
          renameSession: async (sessionId, title) => {
            const result = await ctx.sessions.using(sessionId, { source: 'workspaceOperation' }, reference => reference.binding.session.rename(title))
            if (result && result.ok === false) throw new Error(result.error?.message || '会话重命名失败')
          },
          archiveSession: async (sessionId) => { await ctx.uiWorkspace.archiveSession(sessionId) },
          unarchiveSession: async (sessionId) => { await ctx.uiWorkspace.unarchiveSession(sessionId) },
          createWorkspace: async (workspacePath) => { await ctx.workspaces.create({ path: workspacePath }) },
          pickDirectory: async () => await ctx.uiWorkspace.pickDirectory(),
        }

        ctx.slots.inject('sidebar.workspaces', () => ctx.slots.register({
          name: 'sidebar.workspaces',
          priority: -100,
          inject: () => actions,
        }, SidebarWorkspaces))

        ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
          name: 'conversation.hero.options',
          id: 'deliverable-projects-picker',
          order: 10,
        }, ProjectPicker))
      },
    }
  },
})

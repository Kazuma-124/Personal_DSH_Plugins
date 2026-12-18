window.__ModuleLoader__.load({
  id: '@kazuma-124/dsh-brainmaxxing',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const API = '/api/brainmaxxing'
    const words = {
      zh: {
        title: 'Brainmaxxing 项目记忆',
        intro: '一个插件管理多个项目。通用工作流与默认模板只维护一份；每个项目的脑、工作流、计划和演进结果相互独立。',
        loading: '正在读取项目…', refresh: '刷新', working: '正在处理…',
        addTitle: '添加项目', addHint: '把已有项目目录接入记忆系统。若目录中已有 Brainmaxxing 项目文件，会保留这些文件而不会覆盖。',
        workspace: '从 DSH 工作区选择', chooseWorkspace: '选择一个工作区…',
        path: '项目目录的绝对路径', pathPlaceholder: '例如 C:\\work\\my-project',
        name: '显示名称（可选）', namePlaceholder: '留空则使用目录名',
        seed: '首次创建时放入 16 条起始原则', seedHint: '已有笔记不会被覆盖；关闭后只创建空脑和项目工作流。',
        add: '添加并初始化', adding: '正在初始化…',
        empty: '还没有接入项目。添加一个目录后，它会有自己的脑和工作流。',
        projects: '已管理的项目',
        active: '已启用', paused: '已暂停', unavailable: '目录不可用', uninitialized: '缺少项目清单', invalid: '项目清单损坏', projectIssue: '项目文件需要处理：',
        notes: '{n} 条笔记', workflows: '{n} 个工作流', updates: '{n} 项可更新', custom: '{n} 项已定制',
        conflicts: '{n} 项同名冲突',
        moreUpdates: '{n} 项定制同时有通用更新，已保留你的版本。',
        pause: '暂停', resume: '恢复', sync: '更新未修改项', rebuild: '重建目录', detach: '从管理列表移除',
        syncing: '正在更新…', pausing: '正在暂停…', resuming: '正在恢复…', rebuilding: '正在重建目录…', detaching: '正在移除…',
        details: '查看继承与定制情况', assetKinds: { skill: '工作流', principle: '原则', unknown: '未知' },
        states: { current: '已同步', outdated: '通用版有更新', available: '通用新增，可安装', conflict: '同名文件冲突，未覆盖', modified: '项目已定制', missing: '项目文件缺失', orphan: '共享定义已移除' },
        modifiedWithUpdate: '项目已定制 · 通用版有更新', adopt: '采用通用版本',
        confirmAdopt: '采用通用版本会覆盖项目中这一项的当前内容。继续？',
        confirmDetach: '从管理列表移除“{name}”？项目中的脑、工作流和定制文件都会保留。',
        detached: '已从管理列表移除“{name}”。项目文件仍保留在原目录。',
        detachedWithActive: '已从管理列表移除“{name}”，但有工作流因目标路径冲突未暂停：{names}。请手工处理这些文件。',
        synced: '已更新 {n} 项未修改的通用内容；保留了 {preserved} 项项目定制。',
        syncNothing: '没有可自动更新的项；项目定制和缺失文件不会被覆盖。',
        syncConflicts: '已更新 {updated} 项；保留了 {preserved} 项项目定制；有 {conflicts} 个通用新增项因同名文件冲突未写入，请手工处理。',
        pausedNotice: '已暂停“{name}”的项目工作流；脑和文件保持不变。',
        resumedNotice: '已恢复“{name}”的项目工作流。',
        rebuilt: '目录已重建：共 {n} 条笔记。',
        rebuiltUnchanged: '目录已经是最新：共 {n} 条笔记。',
        initialized: '“{name}”已接入，拥有独立的脑和工作流。',
        adopted: '已为“{name}”采用所选的通用版本。',
        localOnly: '项目内容只写入该项目目录；项目之间不会互相读取或覆盖。',
        failure: '操作失败：', invalidResponse: '接口返回了无效响应', noApi: '找不到工作台接口。安装或重新启用插件后再试。',
        refreshFailed: '操作已提交，但刷新项目列表失败：',
        retry: '重试', seedOn: '起始原则：已写入', seedOff: '起始原则：未写入',
      },
      en: {
        title: 'Brainmaxxing project memory',
        intro: 'One plugin manages many projects. Shared workflows and defaults are maintained once; each project keeps an independent vault, workflows, plans, and learning history.',
        loading: 'Loading projects…', refresh: 'Refresh', working: 'Working…',
        addTitle: 'Add a project', addHint: 'Connect an existing project directory. Existing Brainmaxxing files are preserved and never overwritten during setup.',
        workspace: 'Choose a DSH workspace', chooseWorkspace: 'Select a workspace…',
        path: 'Absolute project directory', pathPlaceholder: 'For example, C:\\work\\my-project',
        name: 'Display name (optional)', namePlaceholder: 'Uses the directory name when empty',
        seed: 'Seed the 16 starter principles on first setup', seedHint: 'Existing notes are never overwritten. When off, setup creates an empty vault and only the project workflows.',
        add: 'Add and initialize', adding: 'Initializing…',
        empty: 'No projects are connected yet. Add a directory to give it its own vault and workflows.',
        projects: 'Managed projects',
        active: 'Enabled', paused: 'Paused', unavailable: 'Directory unavailable', uninitialized: 'Project manifest missing', invalid: 'Project manifest is invalid', projectIssue: 'Project files need attention: ',
        notes: '{n} notes', workflows: '{n} workflows', updates: '{n} updates', custom: '{n} customized',
        conflicts: '{n} same-name conflicts',
        moreUpdates: '{n} customized items also have shared updates; your versions were preserved.',
        pause: 'Pause', resume: 'Resume', sync: 'Update untouched items', rebuild: 'Rebuild index', detach: 'Remove from management',
        syncing: 'Applying updates…', pausing: 'Pausing…', resuming: 'Resuming…', rebuilding: 'Rebuilding index…', detaching: 'Removing…',
        details: 'View inheritance and customizations', assetKinds: { skill: 'Workflow', principle: 'Principle', unknown: 'Unknown' },
        states: { current: 'Up to date', outdated: 'Shared update available', available: 'New shared item available', conflict: 'Same-name file conflict; left untouched', modified: 'Customized in project', missing: 'Project file missing', orphan: 'Shared definition removed' },
        modifiedWithUpdate: 'Customized in project · shared update available', adopt: 'Adopt shared version',
        confirmAdopt: 'Adopting the shared version overwrites this item in the project. Continue?',
        confirmDetach: 'Remove “{name}” from management? Its vault, workflows, and custom files remain intact.',
        detached: 'Removed “{name}” from management. The files remain in the project directory.',
        detachedWithActive: 'Removed “{name}” from management, but some workflows could not be paused because their destination already exists: {names}. Handle those files manually.',
        synced: 'Updated {n} untouched shared items; preserved {preserved} project customizations.',
        syncNothing: 'Nothing can update automatically. Project customizations and missing files are never overwritten.',
        syncConflicts: 'Updated {updated}; preserved {preserved} project customizations; {conflicts} new shared items were not written because same-name files already exist. Resolve those files manually.',
        pausedNotice: 'Paused workflows for “{name}”. Its vault and files are unchanged.',
        resumedNotice: 'Resumed workflows for “{name}”.',
        rebuilt: 'Index rebuilt with {n} notes.',
        rebuiltUnchanged: 'Index was already current with {n} notes.',
        initialized: '“{name}” is connected with its own vault and workflows.',
        adopted: 'Adopted the shared version for “{name}”.',
        localOnly: 'Project content is written only inside that project directory. Projects never read or overwrite each other.',
        failure: 'Operation failed: ', invalidResponse: 'The endpoint returned an invalid response', noApi: 'The workbench endpoint is missing. Install or re-enable the plugin and try again.',
        refreshFailed: 'The change was submitted, but refreshing the project list failed: ',
        retry: 'Retry', seedOn: 'Starter principles: written', seedOff: 'Starter principles: not written',
      },
    }
    let localeService = null
    function translate() {
      return words[localeService.getLocale().active.startsWith('zh') ? 'zh' : 'en']
    }
    const css = `
      .bmx { color:var(--dsw-alias-label-primary); padding:24px; max-width:920px; margin:auto; box-sizing:border-box; }
      .bmx * { box-sizing:border-box; }
      .bmx h2 { font-size:20px; margin:0 0 10px; }
      .bmx h3 { font-size:15px; margin:0; }
      .bmx p { line-height:1.6; color:var(--dsw-alias-label-secondary); margin:8px 0; }
      .bmx button,.bmx input,.bmx select { font:inherit; color:inherit; }
      .bmx button { border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); padding:6px 11px; border-radius:7px; cursor:pointer; }
      .bmx button:hover:not(:disabled) { border-color:var(--dsw-alias-brand-primary); }
      .bmx button:disabled { opacity:.55; cursor:wait; }
      .bmx button:focus-visible,.bmx input:focus-visible,.bmx select:focus-visible,.bmx summary:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
      .bmx .primary { background:var(--dsw-alias-brand-primary); border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-layer-1); }
      .bmx button.danger { color:var(--dsw-alias-state-error-primary); }
      .bmx-top { display:flex; gap:8px; align-items:center; justify-content:space-between; flex-wrap:wrap; margin-bottom:14px; }
      .bmx-panel { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:16px; margin:14px 0; background:var(--dsw-alias-bg-layer-1); }
      .bmx-form { display:grid; gap:10px; grid-template-columns:1fr 1fr; margin-top:12px; }
      .bmx-field { display:flex; flex-direction:column; gap:5px; min-width:0; }
      .bmx-field.wide { grid-column:1 / -1; }
      .bmx-field > span { font-weight:600; font-size:13px; }
      .bmx input[type=text],.bmx select { width:100%; min-width:0; padding:8px 9px; border:1px solid var(--dsw-alias-border-l2); border-radius:6px; background:var(--dsw-alias-bg-base); }
      .bmx input[type=text] { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:13px; }
      .bmx-check { display:flex; align-items:flex-start; gap:8px; line-height:1.5; }
      .bmx-check input { margin-top:4px; accent-color:var(--dsw-alias-brand-primary); }
      .bmx small { color:var(--dsw-alias-label-secondary); line-height:1.5; display:block; }
      .bmx-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
      .bmx-count { color:var(--dsw-alias-label-secondary); font-size:13px; white-space:nowrap; }
      .bmx-project { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:15px; margin:10px 0; background:var(--dsw-alias-bg-layer-1); overflow-wrap:anywhere; }
      .bmx-project[data-enabled=true] { border-left:3px solid var(--dsw-alias-brand-primary); }
      .bmx-project[data-enabled=false] { border-left:3px solid var(--dsw-alias-border-l2); }
      .bmx-head { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
      .bmx-path { font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace; color:var(--dsw-alias-label-secondary); margin:7px 0 10px !important; }
      .bmx-badge { display:inline-flex; align-items:center; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; padding:1px 8px; font-size:12px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
      .bmx-badge.ok { color:var(--dsw-alias-state-success-primary); border-color:var(--dsw-alias-state-success-primary); }
      .bmx-badge.warn { color:var(--dsw-alias-state-warn-primary); border-color:var(--dsw-alias-state-warn-primary); }
      .bmx-stats { display:flex; flex-wrap:wrap; gap:6px 12px; margin:0 0 11px; color:var(--dsw-alias-label-secondary); font-size:13px; }
      .bmx-divider { border-top:1px solid var(--dsw-alias-border-l1); margin-top:12px; padding-top:10px; }
      .bmx details { margin-top:10px; }
      .bmx summary { cursor:pointer; color:var(--dsw-alias-label-secondary); font-size:13px; padding:4px 0; }
      .bmx-asset { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:7px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:13px; }
      .bmx-asset:first-child { border-top:0; }
      .bmx-asset .name { flex:1 1 180px; min-width:0; font-family:ui-monospace,SFMono-Regular,Consolas,monospace; overflow-wrap:anywhere; }
      .bmx-asset .kind { color:var(--dsw-alias-label-secondary); flex:0 0 auto; }
      .bmx-asset button { padding:3px 8px; font-size:12px; }
      .bmx-note { color:var(--dsw-alias-state-warn-primary); font-size:13px; }
      .bmx-error { color:var(--dsw-alias-state-error-primary); }
      .bmx-status { min-height:24px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:1.6; }
      @media (max-width:560px) { .bmx { padding:16px; } .bmx-form { grid-template-columns:1fr; } .bmx-field.wide { grid-column:auto; } }
    `
    function Page() {
      const [locale, setLocale] = React.useState(() => translate())
      const [data, setData] = React.useState(null)
      const [busy, setBusy] = React.useState('')
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [projectPath, setProjectPath] = React.useState('')
      const [projectName, setProjectName] = React.useState('')
      const [seedPrinciples, setSeedPrinciples] = React.useState(true)
      const mounted = React.useRef(true)
      const running = React.useRef(false)
      const generation = React.useRef(0)
      const lastFailed = React.useRef(null)
      const t = locale

      async function request(action = 'list', payload) {
        if (running.current) return
        running.current = true
        const ticket = ++generation.current
        setBusy(action)
        if (action !== 'list') { setNotice(''); }
        setError('')
        try {
          const response = await window.fetch(API, action === 'list'
            ? { cache: 'no-store' }
            : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) })
          if (response.status === 404) throw new Error(t.noApi)
          const raw = await response.text()
          let result
          try { result = JSON.parse(raw) } catch { throw new Error(`${t.invalidResponse} (HTTP ${response.status})`) }
          if (!response.ok) throw new Error(result?.error || `HTTP ${response.status}`)
          if (action === 'list') {
            if (!result || !Array.isArray(result.projects) || !Array.isArray(result.workspaces)) throw new Error(t.invalidResponse)
            if (!mounted.current || generation.current !== ticket) return
            setData(result)
            lastFailed.current = null
            return
          }
          if (action === 'initialize') {
            setNotice(t.initialized.replace('{name}', result.project.name))
            setProjectPath(''); setProjectName(''); setSeedPrinciples(true)
          } else if (action === 'sync') {
            setNotice(result.conflicts > 0
              ? t.syncConflicts.replace('{updated}', result.updated).replace('{preserved}', result.preserved).replace('{conflicts}', result.conflicts)
              : result.updated > 0 ? t.synced.replace('{n}', result.updated).replace('{preserved}', result.preserved) : t.syncNothing)
          } else if (action === 'pause') setNotice(t.pausedNotice.replace('{name}', result.project.name))
          else if (action === 'resume') setNotice(t.resumedNotice.replace('{name}', result.project.name))
          else if (action === 'rebuild') setNotice((result.result.changed ? t.rebuilt : t.rebuiltUnchanged).replace('{n}', result.result.notes))
          else if (action === 'detach') setNotice((result.activeWorkflowsRemaining?.length > 0 ? t.detachedWithActive : t.detached).replace('{name}', result.name).replace('{names}', (result.activeWorkflowsRemaining || []).join(', ')))
          else if (action === 'adopt') setNotice(t.adopted.replace('{name}', result.project.name))
          let nextResult = null
          let refreshFailure = null
          try {
            const next = await window.fetch(API, { cache: 'no-store' })
            nextResult = await next.json()
            if (!next.ok || !nextResult || !Array.isArray(nextResult.projects)) throw new Error(t.invalidResponse)
          } catch (failure) { refreshFailure = failure }
          if (!mounted.current || generation.current !== ticket) return
          if (refreshFailure) {
            // The mutation already succeeded; retrying must only reload state, never repeat it.
            lastFailed.current = { action: 'list' }
            setError(`${t.refreshFailed}${refreshFailure instanceof Error ? refreshFailure.message : String(refreshFailure)}`)
          } else {
            setData(nextResult)
            lastFailed.current = null
          }
        } catch (failure) {
          if (!mounted.current || generation.current !== ticket) return
          lastFailed.current = { action, payload }
          setError(failure instanceof Error ? failure.message : String(failure))
        } finally {
          if (generation.current === ticket) {
            running.current = false
            if (mounted.current) setBusy('')
          }
        }
      }

      React.useEffect(() => {
        mounted.current = true
        const unsubscribe = localeService.subscribe(() => setLocale(translate()))
        request('list')
        const onFocus = () => { if (!document.hidden && !running.current) request('list') }
        window.addEventListener('focus', onFocus)
        return () => {
          mounted.current = false
          generation.current += 1
          running.current = false
          unsubscribe()
          window.removeEventListener('focus', onFocus)
        }
      }, [])

      const disabled = Boolean(busy)
      const workspaceOptions = data ? data.workspaces.filter(workspace => !workspace.registered) : []
      const projects = data?.projects ?? []
      function confirmThen(message, callback) {
        if (typeof window.confirm === 'function' && !window.confirm(message)) return
        callback()
      }
      function assetState(asset) {
        if (asset.state === 'modified' && asset.hasSharedUpdate) return t.modifiedWithUpdate
        return t.states[asset.state] || asset.state
      }
      function statusLabel(project) {
        if (!project.available) return t.unavailable
        if (project.issue) return t.invalid
        if (!project.enabled) return t.paused
        if (!project.initialized) return t.uninitialized
        return t.active
      }
      function projectCard(project) {
        const statusOk = project.available && project.enabled && project.initialized && !project.issue
        return h('article', { className: 'bmx-project', key: project.id, 'data-enabled': statusOk },
          h('div', { className: 'bmx-head' },
            h('h3', null, project.name),
            h('span', { className: 'bmx-badge' + (statusOk ? ' ok' : ' warn') }, statusLabel(project))),
          h('p', { className: 'bmx-path' }, project.path),
          h('div', { className: 'bmx-stats' },
            h('span', null, t.notes.replace('{n}', project.stats.notes)),
            h('span', null, t.workflows.replace('{n}', project.stats.workflows)),
            h('span', null, t.updates.replace('{n}', project.stats.updates)),
            h('span', null, t.custom.replace('{n}', project.stats.modified)),
            project.stats.conflicts > 0 && h('span', null, t.conflicts.replace('{n}', project.stats.conflicts))),
          project.stats.sharedUpdatesForCustomized > 0 && h('p', { className: 'bmx-note' }, t.moreUpdates.replace('{n}', project.stats.sharedUpdatesForCustomized)),
          project.issue && h('p', { role: 'alert', className: 'bmx-error' }, `${t.projectIssue}${project.issue}`),
          h('div', { className: 'bmx-actions' },
            project.available && project.initialized && project.enabled && h('button', { type: 'button', disabled, 'aria-label': `${t.pause}: ${project.name}`, onClick: () => request('pause', { id: project.id }) }, busy === 'pause' ? t.pausing : t.pause),
            project.available && project.initialized && !project.enabled && h('button', { type: 'button', disabled, 'aria-label': `${t.resume}: ${project.name}`, onClick: () => request('resume', { id: project.id }) }, busy === 'resume' ? t.resuming : t.resume),
            project.available && project.initialized && project.stats.updates > 0 && h('button', { type: 'button', disabled, 'aria-label': `${t.sync}: ${project.name}`, onClick: () => request('sync', { id: project.id }) }, busy === 'sync' ? t.syncing : `${t.sync} (${project.stats.updates})`),
            project.available && project.initialized && project.enabled && h('button', { type: 'button', disabled, 'aria-label': `${t.rebuild}: ${project.name}`, onClick: () => request('rebuild', { id: project.id }) }, busy === 'rebuild' ? t.rebuilding : t.rebuild),
            h('button', { type: 'button', className: 'danger', disabled, 'aria-label': `${t.detach}: ${project.name}`, onClick: () => confirmThen(t.confirmDetach.replace('{name}', project.name), () => request('detach', { id: project.id })) }, busy === 'detach' ? t.detaching : t.detach)),
          project.initialized && h('details', null,
            h('summary', null, `${t.details} · ${project.assets.length}`),
            ...project.assets.map(asset => h('div', { className: 'bmx-asset', key: asset.id },
              h('span', { className: 'name' }, asset.name),
              h('span', { className: 'kind' }, t.assetKinds[asset.kind] || t.assetKinds.unknown),
              h('span', { className: 'bmx-badge' + (asset.state === 'current' ? ' ok' : (asset.state === 'missing' || asset.state === 'conflict') ? ' warn' : '') }, assetState(asset)),
              project.available && !['current', 'orphan', 'available', 'conflict'].includes(asset.state) && h('button', { type: 'button', disabled, 'aria-label': `${t.adopt}: ${asset.name} (${project.name})`, onClick: () => confirmThen(t.confirmAdopt, () => request('adopt', { id: project.id, assetId: asset.id })) }, t.adopt)))))
      }

      return h('section', { className: 'bmx', 'aria-busy': disabled },
        h('style', null, css),
        h('div', { className: 'bmx-top' },
          h('div', null, h('h2', null, t.title), h('p', null, t.intro)),
          h('button', { type: 'button', disabled, onClick: () => request('list') }, busy === 'list' ? t.loading : t.refresh)),
        h('div', { role: 'status', 'aria-live': 'polite', className: 'bmx-status' }, busy && busy !== 'list' ? t.working : notice),
        error && h('p', { role: 'alert', className: 'bmx-error' }, `${t.failure}${error} `,
          h('button', { type: 'button', disabled, onClick: () => { const retry = lastFailed.current; if (retry) request(retry.action, retry.payload); else request('list') } }, t.retry)),
        h('div', { className: 'bmx-panel' },
          h('h3', null, t.addTitle),
          h('p', null, t.addHint),
          workspaceOptions.length > 0 && h('label', { className: 'bmx-field wide', htmlFor: 'bmx-workspace' },
            h('span', null, t.workspace),
            h('select', { id: 'bmx-workspace', value: workspaceOptions.some(workspace => workspace.path === projectPath) ? projectPath : '', disabled, onChange: event => {
              const picked = workspaceOptions.find(workspace => workspace.path === event.target.value)
              if (picked) { setProjectPath(picked.path); if (!projectName.trim() && picked.title) setProjectName(picked.title) }
            } },
              h('option', { value: '' }, t.chooseWorkspace),
              ...workspaceOptions.map(workspace => h('option', { key: workspace.id, value: workspace.path }, `${workspace.title || workspace.id} — ${workspace.path}`)))),
          h('form', { className: 'bmx-form', onSubmit: event => { event.preventDefault(); request('initialize', { path: projectPath, name: projectName || undefined, seedPrinciples }) } },
            h('label', { className: 'bmx-field wide', htmlFor: 'bmx-path' }, h('span', null, t.path),
              h('input', { id: 'bmx-path', type: 'text', value: projectPath, placeholder: t.pathPlaceholder, disabled, required: true, onChange: event => setProjectPath(event.target.value) })),
            h('label', { className: 'bmx-field', htmlFor: 'bmx-name' }, h('span', null, t.name),
              h('input', { id: 'bmx-name', type: 'text', value: projectName, placeholder: t.namePlaceholder, disabled, maxLength: 120, onChange: event => setProjectName(event.target.value) })),
            h('div', { className: 'bmx-field' },
              h('label', { className: 'bmx-check' }, h('input', { type: 'checkbox', checked: seedPrinciples, disabled, onChange: event => setSeedPrinciples(event.target.checked) }), h('span', null, t.seed)),
              h('small', null, t.seedHint)),
            h('div', { className: 'bmx-field wide' },
              h('button', { type: 'submit', className: 'primary', disabled: disabled || !projectPath.trim() }, busy === 'initialize' ? t.adding : t.add)))),
        !data && !error && h('p', null, t.loading),
        data && h('div', null,
          h('div', { className: 'bmx-top' }, h('h3', null, t.projects), h('span', { className: 'bmx-count' }, String(projects.length))),
          projects.length === 0 && h('div', { className: 'bmx-panel' }, h('p', null, t.empty)),
          ...projects.map(projectCard),
          h('div', { className: 'bmx-divider' }, h('p', null, t.localOnly))))
    }
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        localeService = ctx.locale
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'brainmaxxing', order: 32, label: () => translate().title,
        }, Page))
      },
    }
  },
})

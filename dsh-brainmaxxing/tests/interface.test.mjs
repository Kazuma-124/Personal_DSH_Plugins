import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { API_PATH, createManagementOperations, executeAgentAction, registerAgentTool, registerManagementRoute } from '../lib/interface.js'
import { ProjectManager } from '../lib/project-manager.js'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const templateRoot = join(packageRoot, 'templates')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'brainmaxxing-interface-test-'))
  const home = join(root, 'home')
  const alpha = join(root, 'alpha')
  const beta = join(root, 'beta')
  for (const directory of [home, alpha, beta]) mkdirSync(directory)
  const manager = new ProjectManager({ home, templateRoot })
  const workspaces = [
    { id: 'w-alpha', title: 'Alpha workspace', path: alpha },
    { id: 'w-beta', title: 'Beta workspace', path: beta },
  ]
  let cwd = alpha
  let registeredTool = null
  const ctx = {
    get(name) {
      if (name === 'workspaceRegistry') return { list: () => workspaces }
      if (name === 'agents') return { currentInitiator: () => ({ session: { header: { cwd } } }) }
      if (name === 'workingDirectory') return { get: () => cwd }
      if (name === 'sessionQuery') return null
      if (name === 'tools') return { register(tool) { registeredTool = tool; return () => {} } }
      return undefined
    },
    effect(callback) { callback(); return () => {} },
  }
  return {
    root, home, alpha, beta, manager, ctx, workspaces,
    setCwd(value) { cwd = value },
    get tool() { return registeredTool },
    setTool(value) { registeredTool = value },
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  }
}

test('management operations expose a registry across projects and validate inputs', async () => {
  const f = fixture()
  try {
    const operate = createManagementOperations(f.ctx, f.manager)
    let listed = await operate({ action: 'list' })
    assert.equal(listed.projects.length, 0)
    assert.equal(listed.workspaces.length, 2)
    mkdirSync(join(f.alpha, '.git'))
    const first = await operate({ action: 'initialize', path: f.alpha, name: 'Alpha', seedPrinciples: true })
    const second = await operate({ action: 'initialize', path: f.beta, name: 'Beta', seedPrinciples: false })
    assert.equal(first.project.stats.workflows, 6)
    assert.equal(second.project.stats.notes, 0)
    f.workspaces.push({ id: 'w-alpha-package', title: 'Alpha package', path: join(f.alpha, 'packages', 'example') })
    listed = await operate({ action: 'list' })
    assert.equal(listed.projects.length, 2)
    assert.equal(listed.workspaces.every(workspace => workspace.registered), true)
    assert.equal(listed.workspaces.length, 3)
    assert.equal((await operate({ action: 'pause', id: first.project.id })).project.enabled, false)
    assert.equal((await operate({ action: 'resume', id: first.project.id })).project.enabled, true)
    await assert.rejects(() => operate({ action: 'drop' }), /Unknown/)
    await assert.rejects(() => operate({ action: 'sync', id: 'not-an-id' }), /identifier/)
    await assert.rejects(() => operate({ action: 'initialize', path: 'relative/path' }), /absolute/)
    assert.equal((await operate({ action: 'list' })).projects.length, 2)
  } finally { f.cleanup() }
})

test('authenticated management route serves GET and POST, rejects malformed and oversized requests', async () => {
  const f = fixture()
  try {
    const route = {}
    f.ctx.get = (() => {
      const original = f.ctx.get
      return name => name === 'connection'
        ? { fetch: { register(definition) { Object.assign(route, definition); return () => {} } } }
        : original(name)
    })()
    registerManagementRoute(f.ctx, f.manager)
    assert.equal(route.path, API_PATH)
    assert.deepEqual(route.methods, ['GET', 'POST'])
    assert.equal(route.requestBody, 'buffered')
    const get = await route.fetch(new Request(`http://127.0.0.1${API_PATH}`, { method: 'GET' }))
    assert.equal(get.status, 200)
    assert.equal((await get.json()).projects.length, 0)
    const post = await route.fetch(new Request(`http://127.0.0.1${API_PATH}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'initialize', path: f.alpha, seedPrinciples: false }),
    }))
    assert.equal(post.status, 200)
    assert.equal((await post.json()).project.stats.workflows, 6)
    const invalid = await route.fetch(new Request(`http://127.0.0.1${API_PATH}`, { method: 'POST', body: '{' }))
    assert.equal(invalid.status, 400)
    const unknownField = await route.fetch(new Request(`http://127.0.0.1${API_PATH}`, { method: 'POST', body: JSON.stringify({ action: 'list', excess: true }) }))
    assert.equal(unknownField.status, 400)
    const tooLarge = await route.fetch(new Request(`http://127.0.0.1${API_PATH}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'initialize', path: 'x'.repeat(40000) }),
    }))
    assert.equal(tooLarge.status, 413)
  } finally { f.cleanup() }
})

test('agent-facing actions resolve only the current directory and stay project scoped', async () => {
  const f = fixture()
  try {
    f.setTool(null)
    registerAgentTool(f.ctx, f.manager)
    assert.equal(f.tool.name, 'brainmaxxing')
    let status = await executeAgentAction(f.ctx, f.manager, { action: 'status' })
    assert.equal(status.activeProject, null)
    const active = await executeAgentAction(f.ctx, f.manager, { action: 'initialize', seedPrinciples: false })
    assert.equal(active.activeProject.name, 'alpha')
    assert.equal(active.activeProject.stats.notes, 0)
    status = await executeAgentAction(f.ctx, f.manager, { action: 'status' })
    assert.equal(status.activeProject.id, active.activeProject.id)
    const rebuilt = await executeAgentAction(f.ctx, f.manager, { action: 'rebuild_index' })
    assert.match(rebuilt.result.indexPath, /alpha[\\/]brain[\\/]index\.md$/)
    const snapshot = await executeAgentAction(f.ctx, f.manager, { action: 'prepare_snapshot', resources: ['brain'] })
    assert.match(snapshot.files.brain, /brain\.md$/)
    assert.equal((await executeAgentAction(f.ctx, f.manager, { action: 'cleanup_scratch', runId: snapshot.runId })).removed, true)
    f.setCwd(f.beta)
    status = await executeAgentAction(f.ctx, f.manager, { action: 'status' })
    assert.equal(status.activeProject, null)
    await assert.rejects(() => executeAgentAction(f.ctx, f.manager, { action: 'rebuild_index' }), /not registered/)
    assert.equal(f.manager.listProjects().length, 1)
    await assert.rejects(() => executeAgentAction(f.ctx, f.manager, { action: 'prepare_history' }), /not registered/)
  } finally { f.cleanup() }
})

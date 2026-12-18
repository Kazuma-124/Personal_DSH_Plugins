import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { apply } from '../index.js'
import { ProjectManager } from '../lib/project-manager.js'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const templateRoot = join(packageRoot, 'templates')
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function fakeContext() {
  const listeners = new Map()
  const ctx = {
    effect(register) { register() },
    get(name) {
      if (name === 'connection') return { fetch: { register: () => () => {} } }
      return undefined
    },
    logger: { warn() {} },
    on(event, handler) { listeners.set(event, handler) },
    skills: { register: () => () => {} },
  }
  return { ctx, emit: (event, ...args) => listeners.get(event)?.(...args) }
}

test('startup memory notice is injected as an identified user message', async () => {
  const root = mkdtempSync(join(tmpdir(), 'brainmaxxing-inject-test-'))
  const previousHome = process.env.DSH_HOME
  try {
    const home = join(root, 'home')
    const projectDir = join(root, 'alpha')
    mkdirSync(home)
    mkdirSync(projectDir)
    new ProjectManager({ home, templateRoot }).initializeProject({ path: projectDir, name: 'Alpha' })
    process.env.DSH_HOME = home

    const { ctx, emit } = fakeContext()
    apply(ctx)
    const injected = []
    const agent = {
      session: { header: { cwd: projectDir } },
      inject(message) { injected.push(message) },
    }
    await emit('agent/created', { agent, source: 'startup' })

    assert.equal(injected.length, 1)
    const message = injected[0]
    // DSH persists injected queue items as user/message events and validates an
    // identified user-role message on reload: a missing id or role corrupts the session.
    assert.equal(typeof message.id, 'string')
    assert.match(message.id, UUID_PATTERN)
    assert.equal(message.role, 'user')
    assert.deepEqual(message.source, { kind: 'brainmaxxing' })
    assert.equal(message.content.length, 1)
    assert.equal(message.content[0].type, 'text')
    assert.match(message.content[0].text, /^<brainmaxxing>/)
    assert.match(message.content[0].text, /<\/brainmaxxing>$/)

    await emit('agent/created', { agent, source: 'startup' })
    assert.equal(injected.length, 2)
    assert.notEqual(injected[0].id, injected[1].id)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    rmSync(root, { recursive: true, force: true })
  }
})
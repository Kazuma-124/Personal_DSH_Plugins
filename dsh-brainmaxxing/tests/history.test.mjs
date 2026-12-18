import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { prepareHistory, prepareSnapshot, visibleConversation } from '../lib/history.js'
import { ProjectManager } from '../lib/project-manager.js'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const templateRoot = join(packageRoot, 'templates')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'brainmaxxing-history-test-'))
  const home = join(root, 'home')
  const alpha = join(root, 'alpha')
  const beta = join(root, 'beta')
  for (const directory of [home, alpha, beta]) mkdirSync(directory)
  mkdirSync(join(alpha, '.git'))
  mkdirSync(join(beta, '.git'))
  const manager = new ProjectManager({ home, templateRoot })
  const project = manager.initializeProject({ path: alpha, name: 'Alpha' })
  return { root, alpha, beta, manager, project, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

function user(text, source = 'user') {
  return { type: 'user/message', data: { role: 'user', content: [{ type: 'text', text }], source: { kind: source } } }
}

function assistant(text) {
  return {
    type: 'assistant/message',
    data: {
      message: {
        role: 'assistant', source: { kind: 'model', provider: 'test', model: 'test' },
        content: [{ type: 'reasoning', text: 'PRIVATE REASONING' }, { type: 'text', text }],
      },
    },
  }
}

function fakeSessionQuery(alpha, beta) {
  const sessions = [
    { header: { id: 'alpha-one', cwd: alpha, createdAt: Date.parse('2026-11-01T10:00:00'), origin: undefined }, live: false },
    { header: { id: 'alpha-two', cwd: join(alpha, 'src'), createdAt: Date.parse('2026-11-02T10:00:00'), origin: 'rewind' }, live: true },
    { header: { id: 'alpha-child', cwd: alpha, createdAt: Date.parse('2026-11-02T11:00:00'), origin: 'subagent' }, live: false },
    { header: { id: 'beta-one', cwd: beta, createdAt: Date.parse('2026-11-02T10:00:00') }, live: false },
  ]
  const surfaces = {
    'alpha-one': { events: [user('Please always run the focused test before the full suite.'), assistant('I will remember that testing preference.'), user('PLUGIN SECRET injected context', 'brainmaxxing')] },
    'alpha-two': { events: [user('<system-reminder>internal UI note</system-reminder> We corrected the migration order twice.'), assistant('The migration order is now documented.'), { type: 'tool/result', data: { content: [{ type: 'text', text: 'TOOL OUTPUT SECRET' }] } }] },
    'alpha-child': { events: [user('DELEGATED SECRET'), assistant('A subagent message should be excluded.')] },
    'beta-one': { events: [user('BETA SECRET never include this'), assistant('A different project should stay isolated.')] },
  }
  return {
    listSessions: async () => sessions,
    readSurface: async id => surfaces[id],
  }
}

test('visible conversation extraction keeps only human-visible text from the current surface', () => {
  const messages = visibleConversation({ events: [
    user('A meaningful human message.'),
    assistant('A meaningful answer.'),
    user('Injected plugin context that must vanish', 'brainmaxxing'),
    { type: 'assistant/message', data: { message: { source: { kind: 'model' }, content: [{ type: 'reasoning', text: 'HIDDEN REASONING' }] } } },
    { type: 'tool/result', data: { content: [{ type: 'text', text: 'TOOL OUTPUT' }] } },
  ] })
  assert.equal(messages.length, 2)
  assert.match(messages[0], /^\[USER\]: A meaningful/)
  assert.match(messages[1], /^\[ASSISTANT\]: A meaningful/)
  assert.doesNotMatch(messages.join('\n'), /Injected|HIDDEN|TOOL OUTPUT/)
})

test('history export isolates the registered project, filters dates, batches files, and can be cleaned', async () => {
  const f = fixture()
  try {
    const query = fakeSessionQuery(f.project.path, f.beta)
    const result = await prepareHistory(f.manager, f.manager._findRecord(f.manager._readRegistry(), f.project.id), query, { batches: 2 })
    assert.equal(result.conversationCount, 2)
    assert.equal(result.batches.length, 2)
    assert.equal(result.skippedSessions, 0)
    const all = result.files.map(file => readFileSync(file, 'utf8')).join('\n')
    assert.match(all, /focused test/)
    assert.match(all, /migration order twice/)
    assert.doesNotMatch(all, /BETA SECRET|DELEGATED SECRET|PLUGIN SECRET|TOOL OUTPUT|PRIVATE REASONING/)
    assert.equal(existsSync(result.batches[0].path), true)
    assert.match(readFileSync(result.batches[0].path, 'utf8'), /\.txt/)

    const dated = await prepareHistory(f.manager, f.manager._findRecord(f.manager._readRegistry(), f.project.id), query, { from: '2026-11-02', to: '2026-11-02' })
    assert.equal(dated.conversationCount, 1)
    assert.match(readFileSync(dated.files[0], 'utf8'), /migration order/)
    await assert.rejects(() => prepareHistory(f.manager, f.manager._findRecord(f.manager._readRegistry(), f.project.id), query, { from: '2026-02-30' }), /YYYY-MM-DD/)
    await assert.rejects(() => prepareHistory(f.manager, f.manager._findRecord(f.manager._readRegistry(), f.project.id), query, { batches: 11 }), /1 to 10/)
    assert.throws(() => f.manager.cleanupScratch(f.manager._findRecord(f.manager._readRegistry(), f.project.id), '../outside'), /Invalid scratch/)

    assert.equal(f.manager.cleanupScratch(f.manager._findRecord(f.manager._readRegistry(), f.project.id), result.runId).removed, true)
    assert.equal(existsSync(join(f.project.path, '.dsh', 'brainmaxxing', 'scratch', result.runId)), false)
    assert.equal(f.manager.cleanupScratch(f.manager._findRecord(f.manager._readRegistry(), f.project.id), dated.runId).removed, true)
  } finally { f.cleanup() }
})

test('audit snapshots include only owned brain and workflow files and cleanup is idempotent', async () => {
  const f = fixture()
  try {
    const record = f.manager._findRecord(f.manager._readRegistry(), f.project.id)
    const snapshot = prepareSnapshot(f.manager, record, ['brain', 'skills'])
    assert.match(snapshot.files.brain, /brain\.md$/)
    assert.match(snapshot.files.skills, /skills\.md$/)
    const brain = readFileSync(snapshot.files.brain, 'utf8')
    const skills = readFileSync(snapshot.files.skills, 'utf8')
    assert.match(brain, /=== index\.md ===/)
    assert.match(brain, /=== principles\/fix-root-causes\.md ===/)
    assert.match(skills, /=== brain-reflect\/SKILL\.md ===/)
    assert.doesNotMatch(skills, /brainmaxxing\/project\.json/)
    assert.equal(f.manager.cleanupScratch(record, snapshot.runId).removed, true)
    assert.equal(f.manager.cleanupScratch(record, snapshot.runId).removed, true)
    assert.throws(() => prepareSnapshot(f.manager, record, ['brain', 'secrets']), /resources/)
  } finally { f.cleanup() }
})

test('history ownership uses the deepest registered project so a nested project never leaks upward', async () => {
  const f = fixture()
  try {
    const parent = f.alpha
    mkdirSync(join(parent, '.git'), { recursive: true })
    const child = join(parent, 'nested-app')
    mkdirSync(join(child, '.git'), { recursive: true })
    // The fixture manager already registered the parent before .git existed.
    const childView = f.manager.initializeProject({ path: child, name: 'Nested' })
    const query = {
      listSessions: async () => [
        { header: { id: 'child-session', cwd: child, createdAt: Date.parse('2026-11-03T10:00:00') }, live: false },
        { header: { id: 'parent-session', cwd: join(parent, 'docs'), createdAt: Date.parse('2026-11-03T10:00:00') }, live: false },
      ],
      readSurface: async id => ({ events: id === 'child-session'
        ? [user('CHILD PROJECT SECRET must stay in the nested project.'), assistant('Nested project answer is here.')]
        : [user('Parent project knowledge belongs only to the parent.'), assistant('Parent project answer is here.')] }),
    }
    const parentRecord = f.manager._findRecord(f.manager._readRegistry(), f.project.id)
    const childRecord = f.manager._findRecord(f.manager._readRegistry(), childView.id)
    const parentResult = await prepareHistory(f.manager, parentRecord, query)
    assert.equal(parentResult.conversationCount, 1)
    assert.doesNotMatch(readFileSync(parentResult.files[0], 'utf8'), /CHILD PROJECT SECRET/)
    assert.match(readFileSync(parentResult.files[0], 'utf8'), /Parent project knowledge/)
    const childResult = await prepareHistory(f.manager, childRecord, query)
    assert.equal(childResult.conversationCount, 1)
    assert.match(readFileSync(childResult.files[0], 'utf8'), /CHILD PROJECT SECRET/)
    assert.doesNotMatch(readFileSync(childResult.files[0], 'utf8'), /Parent project knowledge/)
    f.manager.cleanupScratch(parentRecord, parentResult.runId)
    f.manager.cleanupScratch(childRecord, childResult.runId)
  } finally { f.cleanup() }
})

import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ProjectManager } from '../lib/project-manager.js'
import { prepareSnapshot } from '../lib/history.js'
import { atomicWriteFileSync, sha256Text } from '../lib/util.js'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const templateRoot = join(packageRoot, 'templates')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'brainmaxxing-test-'))
  const home = join(root, 'home')
  const alpha = join(root, 'alpha')
  const beta = join(root, 'beta')
  mkdirSync(home)
  mkdirSync(alpha)
  mkdirSync(beta)
  const manager = new ProjectManager({ home, templateRoot })
  return { root, home, alpha, beta, manager, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

test('one plugin creates independent vaults and editable workflow copies for many projects', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const b = f.manager.initializeProject({ path: f.beta, name: 'Beta' })
    assert.notEqual(a.id, b.id)
    assert.equal(a.stats.notes, 17)
    assert.equal(a.stats.workflows, 6)
    assert.equal(a.assets.length, 22)
    assert.ok(a.assets.every(asset => asset.state === 'current'))
    assert.match(readFileSync(join(a.vaultPath, 'index.md'), 'utf8'), /\[\[principles\/fix-root-causes\]\]/)
    assert.equal(f.manager.listProjects().length, 2)

    const note = join(a.vaultPath, 'codebase', 'only-alpha.md')
    mkdirSync(join(a.vaultPath, 'codebase'), { recursive: true })
    writeFileSync(note, '# Only alpha\n\n- A deployment fact.\n')
    const rebuilt = f.manager.rebuildIndex(a.id)
    assert.equal(rebuilt.changed, true)
    assert.match(readFileSync(join(a.vaultPath, 'index.md'), 'utf8'), /codebase\/only-alpha/)
    assert.doesNotMatch(readFileSync(join(b.vaultPath, 'index.md'), 'utf8'), /only-alpha/)
    assert.equal(existsSync(join(b.vaultPath, 'codebase', 'only-alpha.md')), false)

    const aSkill = join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')
    writeFileSync(aSkill, `${readFileSync(aSkill, 'utf8')}\n- Alpha requires a migration note.\n`)
    const after = f.manager.listProjects()
    const aAfter = after.find(project => project.id === a.id)
    const bAfter = after.find(project => project.id === b.id)
    assert.equal(aAfter.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'modified')
    assert.equal(bAfter.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'current')
    assert.doesNotMatch(readFileSync(join(b.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md'), 'utf8'), /Alpha requires/)
  } finally { f.cleanup() }
})

test('shared updates reach untouched projects and never overwrite customized or removed files', () => {
  const f = fixture()
  try {
    const updatedTemplates = join(f.root, 'updated-templates')
    cpSync(templateRoot, updatedTemplates, { recursive: true })
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const b = f.manager.initializeProject({ path: f.beta, name: 'Beta' })
    const aSkill = join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')
    const original = readFileSync(aSkill, 'utf8')
    writeFileSync(aSkill, `${original}\n- Local alpha rule.\n`)
    const bPrinciple = join(b.vaultPath, 'principles', 'fix-root-causes.md')
    rmSync(bPrinciple)
    const shared = join(updatedTemplates, 'skills', 'brain-reflect', 'SKILL.md')
    writeFileSync(shared, `${readFileSync(shared, 'utf8')}\n+ Shared v2 instruction.\n`)
    const updated = new ProjectManager({ home: f.home, templateRoot: updatedTemplates })
    const before = updated.listProjects()
    const aBefore = before.find(project => project.id === a.id)
    const bBefore = before.find(project => project.id === b.id)
    const aReflect = aBefore.assets.find(asset => asset.id === 'skill:brain-reflect')
    const bReflect = bBefore.assets.find(asset => asset.id === 'skill:brain-reflect')
    assert.equal(aReflect.state, 'modified')
    assert.equal(aReflect.hasSharedUpdate, true)
    assert.equal(bReflect.state, 'outdated')
    assert.equal(bBefore.assets.find(asset => asset.id === 'principle:fix-root-causes').state, 'missing')

    const resultA = updated.syncProject(a.id)
    assert.equal(resultA.updated, 0)
    assert.equal(resultA.preserved >= 1, true)
    assert.match(readFileSync(aSkill, 'utf8'), /Local alpha rule/)
    assert.doesNotMatch(readFileSync(aSkill, 'utf8'), /Shared v2 instruction/)

    const resultB = updated.syncProject(b.id)
    assert.equal(resultB.updated, 1)
    assert.match(readFileSync(join(b.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md'), 'utf8'), /Shared v2 instruction/)
    assert.equal(existsSync(bPrinciple), false)
    assert.equal(resultB.project.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'current')
    assert.equal(resultB.project.assets.find(asset => asset.id === 'principle:fix-root-causes').state, 'missing')

    const adopted = updated.adoptAsset(a.id, 'skill:brain-reflect')
    assert.equal(adopted.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'current')
    assert.match(readFileSync(aSkill, 'utf8'), /Shared v2 instruction/)
    assert.doesNotMatch(readFileSync(aSkill, 'utf8'), /Local alpha rule/)
  } finally { f.cleanup() }
})

test('pause, resume, detach, and reattach preserve project-owned data and keep projects isolated', () => {
  const f = fixture()
  try {
    mkdirSync(join(f.alpha, '.git'))
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const b = f.manager.initializeProject({ path: f.beta, name: 'Beta' })
    const marker = join(a.vaultPath, 'alpha-memory.md')
    writeFileSync(marker, '# Alpha memory\n\n- Keep this.\n')
    const paused = f.manager.pauseProject(a.id)
    assert.equal(paused.enabled, false)
    assert.equal(paused.assets.every(asset => asset.kind !== 'skill' || asset.state === 'current'), true)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')), false)
    assert.equal(existsSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills', 'brain-reflect', 'SKILL.md')), true)
    assert.equal(f.manager.startupContext(paused), null)
    assert.equal(f.manager.activeProjectForCwd(join(a.path, 'src')).id, a.id)
    assert.equal(f.manager.listProjects().find(project => project.id === b.id).enabled, true)

    const resumed = f.manager.resumeProject(a.id)
    assert.equal(resumed.enabled, true)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')), true)
    assert.match(f.manager.startupContext(resumed), /\[\[alpha-memory\]\]/)
    assert.match(readFileSync(join(a.vaultPath, 'index.md'), 'utf8'), /alpha-memory/)
    assert.equal(existsSync(marker), true)

    const detached = f.manager.detachProject(a.id)
    assert.equal(detached.detached, true)
    assert.equal(detached.name, 'Alpha')
    assert.equal(f.manager.listProjects().length, 1)
    assert.equal(existsSync(marker), true)
    assert.equal(existsSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills', 'brain-reflect', 'SKILL.md')), true)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')), false)

    const readded = f.manager.initializeProject({ path: a.path, name: 'Alpha again', seedPrinciples: true })
    assert.equal(readded.enabled, false)
    assert.equal(readded.name, 'Alpha again')
    assert.equal(f.manager.resumeProject(readded.id).enabled, true)
    assert.equal(existsSync(marker), true)
  } finally { f.cleanup() }
})

test('reattach recognizes a paused project even when one workflow file was already missing', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    rmSync(join(a.path, '.dsh', 'skills', 'brain-notes'), { recursive: true })
    const paused = f.manager.pauseProject(a.id)
    assert.equal(paused.enabled, false)
    assert.equal(paused.assets.find(asset => asset.id === 'skill:brain-notes').state, 'missing')
    assert.equal(paused.assets.filter(asset => asset.kind === 'skill' && asset.state === 'current').length, 5)
    f.manager.detachProject(a.id)
    const readded = f.manager.initializeProject({ path: a.path, name: 'Alpha' })
    assert.equal(readded.enabled, false)
    assert.equal(readded.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'current')
    assert.equal(f.manager.resumeProject(readded.id).enabled, true)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')), true)
  } finally { f.cleanup() }
})

test('existing vault notes are preserved and reported as project customizations', () => {
  const f = fixture()
  try {
    const principle = join(f.alpha, 'brain', 'principles', 'fix-root-causes.md')
    mkdirSync(join(f.alpha, 'brain', 'principles'), { recursive: true })
    writeFileSync(principle, '# Our root-cause rule\n\n- Existing project wording.\n')
    const view = f.manager.initializeProject({ path: f.alpha })
    assert.match(readFileSync(principle, 'utf8'), /Existing project wording/)
    assert.equal(view.assets.find(asset => asset.id === 'principle:fix-root-causes').state, 'modified')
    assert.equal(view.stats.notes >= 17, true)
  } finally { f.cleanup() }
})

test('empty-vault setup records only workflows and invalid requests leave the registry unchanged', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, seedPrinciples: false })
    assert.equal(a.stats.notes, 0)
    assert.equal(a.stats.workflows, 6)
    assert.equal(a.assets.length, 6)
    assert.throws(() => f.manager.initializeProject({ path: f.alpha }), /already has/)
    assert.throws(() => f.manager.initializeProject({ path: 'relative\\project' }), /absolute/)
    assert.throws(() => f.manager.initializeProject({ path: join(f.beta, 'missing') }), /does not exist/)
    assert.equal(f.manager.listProjects().length, 1)
  } finally { f.cleanup() }
})

test('a directory selected below a Git root resolves to the DSH project root', () => {
  const f = fixture()
  try {
    mkdirSync(join(f.alpha, '.git'))
    const nested = join(f.alpha, 'packages', 'example')
    mkdirSync(nested, { recursive: true })
    const view = f.manager.initializeProject({ path: nested, name: 'Example' })
    assert.equal(view.path, f.alpha)
    assert.equal(view.name, 'Example')
    assert.equal(view.stats.workflows, 6)
    assert.throws(() => f.manager.initializeProject({ path: f.alpha, name: 'Duplicate' }), /already has/)
    assert.equal(existsSync(join(f.alpha, 'brain', 'index.md')), true)
  } finally { f.cleanup() }
})

test('session ownership follows DSH skill roots: Git descendants inherit, non-Git directories require the exact root', () => {
  const f = fixture()
  try {
    const plain = f.manager.initializeProject({ path: f.alpha, name: 'Plain directory' })
    assert.equal(f.manager.activeProjectForCwd(f.alpha).id, plain.id)
    assert.equal(f.manager.activeProjectForCwd(join(f.alpha, 'subdir')), null)
    mkdirSync(join(f.beta, '.git'))
    mkdirSync(join(f.beta, 'packages', 'app'), { recursive: true })
    const repo = f.manager.initializeProject({ path: join(f.beta, 'packages', 'app'), name: 'Git repository' })
    assert.equal(repo.path, f.beta)
    assert.equal(f.manager.activeProjectForCwd(join(f.beta, 'packages', 'app', 'source')).id, repo.id)
    const nestedRepo = join(plain.path, 'inner')
    mkdirSync(join(nestedRepo, '.git'), { recursive: true })
    assert.equal(f.manager.activeProjectForCwd(nestedRepo), null)
    assert.equal(f.manager.activeProjectForCwd(join(nestedRepo, 'source')), null)
  } finally { f.cleanup() }
})

test('manifest validation rejects path traversal before pause or snapshot can touch external files', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const victim = join(f.root, 'victim')
    mkdirSync(victim)
    writeFileSync(join(victim, 'SKILL.md'), 'EXTERNAL FILE SECRET')
    const manifestPath = join(a.path, '.dsh', 'brainmaxxing', 'project.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    manifest.assets['skill:../../../victim'] = {
      kind: 'skill', name: '../../../victim', relativePath: '.dsh/skills/../../../victim/SKILL.md',
      sourceHash: 'a'.repeat(64), installedAt: new Date().toISOString(),
    }
    writeFileSync(manifestPath, JSON.stringify(manifest))
    const listed = f.manager.listProjects()
    assert.equal(listed.length, 1)
    assert.equal(listed[0].initialized, false)
    assert.match(listed[0].issue, /invalid Brainmaxxing asset identifier/)
    assert.throws(() => f.manager.pauseProject(a.id), /invalid Brainmaxxing asset identifier/)
    assert.throws(() => prepareSnapshot(f.manager, f.manager._findRecord(f.manager._readRegistry(), a.id), ['skills']), /invalid Brainmaxxing asset identifier/)
    assert.equal(readFileSync(join(victim, 'SKILL.md'), 'utf8'), 'EXTERNAL FILE SECRET')
    assert.equal(existsSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills')), false)
  } finally { f.cleanup() }
})

test('a corrupt project is contained, other projects stay manageable, and detach permits recovery', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const b = f.manager.initializeProject({ path: f.beta, name: 'Beta' })
    const manifestPath = join(a.path, '.dsh', 'brainmaxxing', 'project.json')
    const validManifest = readFileSync(manifestPath, 'utf8')
    writeFileSync(manifestPath, '{ not valid JSON')
    let listed = f.manager.listProjects()
    assert.equal(listed.length, 2)
    const broken = listed.find(project => project.id === a.id)
    const healthy = listed.find(project => project.id === b.id)
    assert.equal(broken.initialized, false)
    assert.match(broken.issue, /Cannot read this project's Brainmaxxing manifest/)
    assert.equal(healthy.initialized, true)
    assert.equal(healthy.stats.workflows, 6)
    // A healthy project remains writable while the bad one is present.
    assert.equal(f.manager.rebuildIndex(b.id).notes, 17)
    // Detach does not need to trust or rewrite the corrupted manifest.
    assert.equal(f.manager.detachProject(a.id).detached, true)
    listed = f.manager.listProjects()
    assert.equal(listed.length, 1)
    assert.equal(existsSync(manifestPath), true)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-notes')), false)
    assert.equal(existsSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills', 'brain-notes', 'SKILL.md')), true)
    writeFileSync(manifestPath, validManifest)
    const recovered = f.manager.initializeProject({ path: a.path, name: 'Alpha' })
    assert.equal(recovered.initialized, true)
    assert.equal(recovered.enabled, false)
    assert.equal(recovered.stats.current, 22)
    assert.equal(f.manager.resumeProject(recovered.id).enabled, true)
  } finally { f.cleanup() }
})

test('a failed first setup rolls back instead of leaving a registered project without its workflows', () => {
  const f = fixture()
  try {
    // A directory occupying the generated index path makes index writing fail after other files were created.
    mkdirSync(join(f.alpha, 'brain', 'index.md'), { recursive: true })
    assert.throws(() => f.manager.initializeProject({ path: f.alpha, name: 'Broken index' }))
    assert.equal(f.manager.listProjects().length, 0)
    assert.equal(existsSync(join(f.alpha, '.dsh', 'skills', 'brain-notes')), false)
    assert.equal(existsSync(join(f.alpha, '.dsh', 'brainmaxxing', 'project.json')), false)
  } finally { f.cleanup() }
})

test('new shared workflows and opted-in principles are delivered incrementally without replacing conflicts', () => {
  const f = fixture()
  try {
    const seeded = f.manager.initializeProject({ path: f.alpha, name: 'Seeded' })
    const empty = f.manager.initializeProject({ path: f.beta, name: 'Empty', seedPrinciples: false })
    const updatedTemplates = join(f.root, 'updated-templates')
    cpSync(templateRoot, updatedTemplates, { recursive: true })
    writeFileSync(join(updatedTemplates, 'starter', 'brain', 'principles', 'new-shared-principle.md'), '# New shared principle\n\n- Act on evidence.\n')
    const updated = new ProjectManager({ home: f.home, templateRoot: updatedTemplates })
    const extra = {
      id: 'skill:brain-observe', kind: 'skill', name: 'brain-observe',
      relativePath: '.dsh/skills/brain-observe/SKILL.md', content: '---\nname: brain-observe\ndescription: New shared workflow.\n---\n\n# Observe\n',
      sourceHash: sha256Text('---\nname: brain-observe\ndescription: New shared workflow.\n---\n\n# Observe\n'),
    }
    updated.catalog.push(extra)
    updated.assetById.set(extra.id, extra)
    let before = updated.listProjects()
    const seededBefore = before.find(project => project.id === seeded.id)
    const emptyBefore = before.find(project => project.id === empty.id)
    assert.equal(seededBefore.assets.find(asset => asset.id === 'principle:new-shared-principle').state, 'available')
    assert.equal(seededBefore.assets.find(asset => asset.id === 'skill:brain-observe').state, 'available')
    assert.equal(seededBefore.stats.available, 2)
    assert.equal(seededBefore.stats.updates, 2)
    assert.equal(emptyBefore.assets.some(asset => asset.id === 'principle:new-shared-principle'), false)
    assert.equal(emptyBefore.assets.find(asset => asset.id === 'skill:brain-observe').state, 'available')

    // An existing unmanaged directory with the new skill name is a conflict, never an overwrite target.
    const conflict = join(empty.path, '.dsh', 'skills', 'brain-observe', 'SKILL.md')
    mkdirSync(join(empty.path, '.dsh', 'skills', 'brain-observe'), { recursive: true })
    writeFileSync(conflict, '# Project-owned observe workflow\n')
    const conflicted = updated.listProjects().find(project => project.id === empty.id)
    assert.equal(conflicted.assets.find(asset => asset.id === 'skill:brain-observe').state, 'conflict')
    assert.equal(conflicted.stats.updates, 0)
    assert.equal(conflicted.stats.conflicts, 1)
    const emptySync = updated.syncProject(empty.id)
    assert.equal(emptySync.conflicts, 1)
    assert.equal(emptySync.updated, 0)
    assert.equal(readFileSync(conflict, 'utf8'), '# Project-owned observe workflow\n')
    assert.equal(emptySync.project.assets.some(asset => asset.id === 'principle:new-shared-principle'), false)

    const seededSync = updated.syncProject(seeded.id)
    assert.equal(seededSync.updated, 2)
    assert.equal(seededSync.project.assets.find(asset => asset.id === 'principle:new-shared-principle').state, 'current')
    assert.equal(seededSync.project.assets.find(asset => asset.id === 'skill:brain-observe').state, 'current')
    assert.equal(existsSync(join(seeded.path, '.dsh', 'skills', 'brain-observe', 'SKILL.md')), true)
    assert.equal(existsSync(join(seeded.path, 'brain', 'principles', 'new-shared-principle.md')), true)
  } finally { f.cleanup() }
})

test('a project whose manifest was deleted can be detached and re-added without losing or overwriting its workflows', () => {
  const f = fixture()
  try {
    const a = f.manager.initializeProject({ path: f.alpha, name: 'Alpha' })
    const skill = join(a.path, '.dsh', 'skills', 'brain-reflect', 'SKILL.md')
    writeFileSync(skill, `${readFileSync(skill, 'utf8')}\n- Project-owned recovery rule.\n`)
    const note = join(a.vaultPath, 'codebase', 'remember.md')
    mkdirSync(dirname(note), { recursive: true })
    writeFileSync(note, '# Remember\n\n- Keep this note through recovery.\n')
    const manifestPath = join(a.path, '.dsh', 'brainmaxxing', 'project.json')
    rmSync(manifestPath)
    assert.equal(f.manager.listProjects()[0].initialized, false)
    assert.equal(f.manager.detachProject(a.id).activeWorkflowsRemaining.length, 0)
    assert.equal(existsSync(join(a.path, '.dsh', 'skills', 'brain-reflect')), false)
    assert.equal(existsSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills', 'brain-reflect', 'SKILL.md')), true)

    const recovered = f.manager.initializeProject({ path: a.path, name: 'Alpha recovered' })
    assert.equal(recovered.enabled, false)
    assert.equal(recovered.initialized, true)
    assert.equal(recovered.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'modified')
    assert.match(readFileSync(join(a.path, '.dsh', 'brainmaxxing', 'paused-skills', 'brain-reflect', 'SKILL.md'), 'utf8'), /Project-owned recovery rule/)
    assert.equal(existsSync(note), true)
    const resumed = f.manager.resumeProject(recovered.id)
    assert.equal(resumed.enabled, true)
    assert.match(readFileSync(skill, 'utf8'), /Project-owned recovery rule/)
    assert.match(f.manager.startupContext(resumed), /\[\[codebase\/remember\]\]/)
  } finally { f.cleanup() }
})

test('a partial sync failure preserves per-asset progress so the next shared update is classified correctly', () => {
  const f = fixture()
  try {
    const b = f.manager.initializeProject({ path: f.beta, name: 'Beta' })
    const v2 = join(f.root, 'v2-templates')
    cpSync(templateRoot, v2, { recursive: true })
    for (const name of ['brain-notes', 'brain-reflect']) {
      const path = join(v2, 'skills', name, 'SKILL.md')
      writeFileSync(path, `${readFileSync(path, 'utf8')}\nShared version two for ${name}.\n`)
    }
    let failed = true
    const writer = (target, value) => {
      if (failed && target.replaceAll('\\', '/').endsWith('/brain-reflect/SKILL.md')) {
        failed = false
        throw new Error('simulated write failure on second asset')
      }
      return atomicWriteFileSync(target, value)
    }
    const v2Manager = new ProjectManager({ home: f.home, templateRoot: v2, writeAsset: writer })
    assert.throws(() => v2Manager.syncProject(b.id), /simulated write failure/)
    let afterFailure = v2Manager.listProjects().find(project => project.id === b.id)
    assert.equal(afterFailure.assets.find(asset => asset.id === 'skill:brain-notes').state, 'current')
    assert.equal(afterFailure.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'outdated')
    const retry = v2Manager.syncProject(b.id)
    assert.equal(retry.updated, 1)
    assert.equal(retry.project.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'current')

    const v3 = join(f.root, 'v3-templates')
    cpSync(v2, v3, { recursive: true })
    for (const name of ['brain-notes', 'brain-reflect']) {
      const path = join(v3, 'skills', name, 'SKILL.md')
      writeFileSync(path, `${readFileSync(path, 'utf8')}\nShared version three for ${name}.\n`)
    }
    const v3Manager = new ProjectManager({ home: f.home, templateRoot: v3 })
    const afterV3 = v3Manager.listProjects().find(project => project.id === b.id)
    assert.equal(afterV3.assets.find(asset => asset.id === 'skill:brain-notes').state, 'outdated')
    assert.equal(afterV3.assets.find(asset => asset.id === 'skill:brain-reflect').state, 'outdated')
  } finally { f.cleanup() }
})

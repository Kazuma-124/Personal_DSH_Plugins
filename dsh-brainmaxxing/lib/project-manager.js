import { createHash } from 'node:crypto'
import {
  existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { loadCatalog, SKILL_NAMES, starterFiles } from './assets.js'
import { brainNotes, brainSummary, rebuildBrainIndex } from './brain.js'
import { atomicWriteFileSync, canonicalPath, isPlainObject, normalizeText, nowIso, pathExists, sha256Text } from './util.js'

const REGISTRY_VERSION = 1
const MANIFEST_VERSION = 1
const MAX_INDEX_INJECTION = 12000
const ASSET_ID = /^(skill|principle):([a-z0-9]+(?:-[a-z0-9]+)*)$/

function stateError(message) {
  const error = new Error(message)
  error.name = 'BrainmaxxingStateError'
  return error
}

function publicRecord(record) {
  return {
    id: record.id,
    name: record.name,
    path: record.path,
    enabled: record.enabled,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

/** DSH discovers project skills from the nearest Git root, or from the working directory when there is none. */
function dshProjectRoot(directory) {
  let current = directory
  for (;;) {
    if (existsSync(join(current, '.git'))) return current
    const parent = dirname(current)
    if (parent === current) return directory
    current = parent
  }
}

/**
 * File-backed registry for many independent projects. The shared catalog is
 * read-only input from the plugin package; every mutable document lives under
 * a project root or the Brainmaxxing profile data directory.
 */
export class ProjectManager {
  constructor({ home, templateRoot, clock = () => Date.now(), writeAsset = atomicWriteFileSync }) {
    if (!home) throw new TypeError('A profile data home is required')
    if (!templateRoot) throw new TypeError('A shared template root is required')
    this.home = resolve(home)
    this.dataDir = join(this.home, 'brainmaxxing')
    this.registryFile = join(this.dataDir, 'projects.json')
    this.templateRoot = resolve(templateRoot)
    this.clock = clock
    this.writeAsset = writeAsset
    this.catalog = loadCatalog(this.templateRoot)
    this.assetById = new Map(this.catalog.map(asset => [asset.id, asset]))
    this.starters = starterFiles(this.templateRoot)
  }

  _readRegistry() {
    let parsed
    try { parsed = JSON.parse(readFileSync(this.registryFile, 'utf8')) } catch (error) {
      if (error?.code === 'ENOENT') return { format: REGISTRY_VERSION, projects: [] }
      throw stateError(`Cannot read the project registry: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!isPlainObject(parsed) || parsed.format !== REGISTRY_VERSION || !Array.isArray(parsed.projects)) {
      throw stateError('The Brainmaxxing project registry has an unsupported format')
    }
    const seenIds = new Set()
    const seenPaths = new Set()
    const projects = parsed.projects.map(raw => {
      if (!isPlainObject(raw) || typeof raw.id !== 'string' || typeof raw.path !== 'string' || typeof raw.name !== 'string'
        || typeof raw.enabled !== 'boolean') throw stateError('The Brainmaxxing project registry contains an invalid project')
      const projectPath = resolve(raw.path)
      const key = process.platform === 'win32' ? projectPath.toLowerCase() : projectPath
      if (!/^bm-[a-f0-9]{12}$/.test(raw.id) || seenIds.has(raw.id) || seenPaths.has(key)) {
        throw stateError('The Brainmaxxing project registry contains duplicate or invalid identifiers')
      }
      seenIds.add(raw.id)
      seenPaths.add(key)
      return { ...raw, path: projectPath, createdAt: raw.createdAt ?? new Date(0).toISOString(), updatedAt: raw.updatedAt ?? new Date(0).toISOString() }
    })
    return { format: REGISTRY_VERSION, projects }
  }

  _writeRegistry(registry) {
    atomicWriteFileSync(this.registryFile, `${JSON.stringify(registry, null, 2)}\n`)
  }

  _manifestFile(projectRoot) {
    return join(projectRoot, '.dsh', 'brainmaxxing', 'project.json')
  }

  _readManifest(projectRoot) {
    let parsed
    try { parsed = JSON.parse(readFileSync(this._manifestFile(projectRoot), 'utf8')) } catch (error) {
      if (error?.code === 'ENOENT') return null
      throw stateError(`Cannot read this project's Brainmaxxing manifest: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!isPlainObject(parsed) || parsed.format !== MANIFEST_VERSION || !isPlainObject(parsed.assets)) {
      throw stateError('This project has an unsupported Brainmaxxing manifest')
    }
    if (parsed.options !== undefined) {
      if (!isPlainObject(parsed.options) || typeof parsed.options.followStarterPrinciples !== 'boolean') {
        throw stateError('This project contains invalid Brainmaxxing options')
      }
    }
    for (const [assetId, record] of Object.entries(parsed.assets)) {
      const match = ASSET_ID.exec(assetId)
      if (!match || match[2].length > 80) throw stateError('This project contains an invalid Brainmaxxing asset identifier')
      if (!isPlainObject(record) || typeof record.sourceHash !== 'string' || typeof record.relativePath !== 'string'
        || typeof record.name !== 'string') throw stateError('This project contains an invalid Brainmaxxing asset record')
      const expectedPath = match[1] === 'skill'
        ? `.dsh/skills/${match[2]}/SKILL.md`
        : `brain/principles/${match[2]}.md`
      if (record.kind !== match[1] || record.name !== match[2] || record.relativePath !== expectedPath) {
        throw stateError('This project contains an invalid Brainmaxxing asset path')
      }
      if (!/^[a-f0-9]{64}$/.test(record.sourceHash)) throw stateError('This project contains an invalid Brainmaxxing source hash')
      if (record.installedAt !== undefined && typeof record.installedAt !== 'string') {
        throw stateError('This project contains an invalid Brainmaxxing install timestamp')
      }
    }
    return parsed
  }

  _followsStarterPrinciples(manifest) {
    if (manifest.options && typeof manifest.options.followStarterPrinciples === 'boolean') {
      return manifest.options.followStarterPrinciples
    }
    // Manifests written before options existed: starter principles were either seeded or not.
    return Object.keys(manifest.assets).some(assetId => assetId.startsWith('principle:'))
  }

  _writeManifest(projectRoot, manifest) {
    atomicWriteFileSync(this._manifestFile(projectRoot), `${JSON.stringify(manifest, null, 2)}\n`)
  }

  _idForPath(projectPath) {
    const key = process.platform === 'win32' ? projectPath.toLowerCase() : projectPath
    return `bm-${createHash('sha256').update(key, 'utf8').digest('hex').slice(0, 12)}`
  }

  _brainRoot(projectRoot) {
    return join(projectRoot, 'brain')
  }

  _pausedSkillsRoot(projectRoot) {
    return join(projectRoot, '.dsh', 'brainmaxxing', 'paused-skills')
  }

  _assetPath(projectRoot, assetId, enabled, record) {
    if (assetId.startsWith('skill:')) {
      const name = assetId.slice('skill:'.length)
      return enabled
        ? join(projectRoot, '.dsh', 'skills', name, 'SKILL.md')
        : join(this._pausedSkillsRoot(projectRoot), name, 'SKILL.md')
    }
    const asset = this.assetById.get(assetId)
    const relativePath = asset?.relativePath ?? record?.relativePath
    if (typeof relativePath !== 'string' || relativePath.includes('..') || relativePath.startsWith('/') || relativePath.includes('\\')) {
      throw stateError(`Invalid managed asset path: ${assetId}`)
    }
    return join(projectRoot, ...relativePath.split('/'))
  }

  _assetStatus(record, manifest, assetId) {
    const installed = manifest.assets[assetId]
    const shared = this.assetById.get(assetId)
    const filePath = this._assetPath(record.path, assetId, record.enabled, installed)
    const relativePath = shared?.relativePath ?? installed.relativePath
    if (!shared) {
      return { id: assetId, kind: 'unknown', name: installed.name, relativePath, state: 'orphan', hasSharedUpdate: false }
    }
    let installedHash
    try { installedHash = sha256Text(readFileSync(filePath, 'utf8')) } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    const sharedChanged = installed.sourceHash !== shared.sourceHash
    let state
    if (installedHash === undefined) state = 'missing'
    else if (installedHash === shared.sourceHash) state = 'current'
    else if (installedHash === installed.sourceHash && sharedChanged) state = 'outdated'
    else state = 'modified'
    return {
      id: assetId,
      kind: shared.kind,
      name: shared.name,
      relativePath,
      state,
      hasSharedUpdate: sharedChanged && state !== 'current',
    }
  }

  _availableStatuses(record, manifest) {
    const followPrinciples = this._followsStarterPrinciples(manifest)
    return this.catalog
      .filter(asset => !manifest.assets[asset.id] && (asset.kind === 'skill' || followPrinciples))
      .map(asset => {
        const occupied = asset.kind === 'skill' && existsSync(join(record.path, ...asset.relativePath.split('/')))
        return {
          id: asset.id,
          kind: asset.kind,
          name: asset.name,
          relativePath: asset.relativePath,
          state: occupied ? 'conflict' : 'available',
          hasSharedUpdate: true,
        }
      })
  }

  _view(record) {
    let missingPath = true
    try { missingPath = !pathExists(record.path) || !statSync(record.path).isDirectory() } catch {}
    let manifest = null
    let issue = null
    if (!missingPath) {
      try { manifest = this._readManifest(record.path) } catch (error) {
        issue = error instanceof Error ? error.message : String(error)
      }
    }
    let assets = []
    if (manifest) {
      try {
        assets = Object.keys(manifest.assets)
          .sort((left, right) => {
            const leftOrder = this.catalog.findIndex(asset => asset.id === left)
            const rightOrder = this.catalog.findIndex(asset => asset.id === right)
            return (leftOrder === -1 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder === -1 ? Number.MAX_SAFE_INTEGER : rightOrder)
          })
          .map(assetId => this._assetStatus(record, manifest, assetId))
        assets = [...assets, ...this._availableStatuses(record, manifest)]
          .sort((left, right) => {
            const leftOrder = this.catalog.findIndex(asset => asset.id === left.id)
            const rightOrder = this.catalog.findIndex(asset => asset.id === right.id)
            return (leftOrder === -1 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder === -1 ? Number.MAX_SAFE_INTEGER : rightOrder)
          })
      } catch (error) {
        issue = error instanceof Error ? error.message : String(error)
        assets = []
      }
    }
    const counts = { current: 0, outdated: 0, available: 0, conflict: 0, modified: 0, missing: 0, orphan: 0 }
    for (const asset of assets) counts[asset.state] += 1
    let summary = { noteCount: 0, hasIndex: false, updatedAt: null }
    if (!missingPath) {
      try { summary = brainSummary(this._brainRoot(record.path)) } catch (error) {
        issue ??= error instanceof Error ? error.message : String(error)
      }
    }
    return {
      ...publicRecord(record),
      available: !missingPath,
      initialized: Boolean(manifest) && issue === null,
      issue,
      vaultPath: join(record.path, 'brain'),
      manifestPath: this._manifestFile(record.path),
      assets,
      stats: {
        notes: summary.noteCount,
        workflows: assets.filter(asset => asset.kind === 'skill' && asset.state !== 'missing' && asset.state !== 'orphan' && asset.state !== 'available' && asset.state !== 'conflict').length,
        current: counts.current,
        outdated: counts.outdated,
        available: counts.available,
        updates: counts.outdated + counts.available,
        conflicts: counts.conflict,
        modified: counts.modified,
        missing: counts.missing,
        sharedUpdatesForCustomized: assets.filter(asset => asset.state === 'modified' && asset.hasSharedUpdate).length,
      },
      brain: summary,
    }
  }

  _findRecord(registry, id) {
    const record = registry.projects.find(project => project.id === id)
    if (!record) throw new TypeError('Unknown project')
    return record
  }

  listProjects() {
    return this._readRegistry().projects.map(record => this._view(record))
  }

  recordForCwd(cwd) {
    if (typeof cwd !== 'string' || cwd.length === 0) return null
    const candidate = canonicalPath(dshProjectRoot(canonicalPath(cwd)))
    const comparable = process.platform === 'win32' ? candidate.toLowerCase() : candidate
    return this._readRegistry().projects.find(record => {
      const projectPath = process.platform === 'win32' ? record.path.toLowerCase() : record.path
      return comparable === projectPath
    }) ?? null
  }

  activeProjectForCwd(cwd) {
    const record = this.recordForCwd(cwd)
    return record === null ? null : this._view(record)
  }

  /**
   * Register a directory. Existing managed files are re-attached without
   * overwriting their contents; a fresh directory receives the project copy.
   */
  initializeProject({ path: inputPath, name, seedPrinciples = true } = {}) {
    if (typeof inputPath !== 'string' || inputPath.trim() === '' || !isAbsolute(inputPath.trim())) {
      throw new TypeError('An absolute project directory is required')
    }
    const requested = resolve(inputPath.trim())
    if (!pathExists(requested) || !statSync(requested).isDirectory()) throw new TypeError('The project directory does not exist')
    const projectRoot = canonicalPath(dshProjectRoot(requested))
    const registry = this._readRegistry()
    const duplicate = registry.projects.find(record => {
      const left = process.platform === 'win32' ? record.path.toLowerCase() : record.path
      const right = process.platform === 'win32' ? projectRoot.toLowerCase() : projectRoot
      return left === right
    })
    if (duplicate) throw new TypeError('This directory already has a registered Brainmaxxing project')
    if (typeof seedPrinciples !== 'boolean') throw new TypeError('seedPrinciples must be a boolean')
    const displayName = (typeof name === 'string' && name.trim() !== '' ? name.trim() : basename(projectRoot)).slice(0, 120)
    const now = nowIso(this.clock)
    const existingManifest = this._readManifest(projectRoot)
    if (existingManifest) {
      const id = this._idForPath(projectRoot)
      if (registry.projects.some(record => record.id === id)) throw stateError('A different project already uses this identifier')
      const managedSkills = Object.keys(existingManifest.assets).filter(assetId => assetId.startsWith('skill:'))
      const anyActive = managedSkills.some(assetId => existsSync(join(projectRoot, '.dsh', 'skills', assetId.slice(6), 'SKILL.md')))
      const anyPaused = managedSkills.some(assetId => existsSync(join(this._pausedSkillsRoot(projectRoot), assetId.slice(6), 'SKILL.md')))
      const enabled = anyActive || !anyPaused
      const record = { id, name: displayName, path: projectRoot, enabled, createdAt: now, updatedAt: now }
      registry.projects.push(record)
      this._writeRegistry(registry)
      if (enabled) rebuildBrainIndex(this._brainRoot(projectRoot))
      return this._view(record)
    }

    const anyKnownActive = SKILL_NAMES.some(name => existsSync(join(projectRoot, '.dsh', 'skills', name, 'SKILL.md')))
    const anyKnownPaused = SKILL_NAMES.some(name => existsSync(join(this._pausedSkillsRoot(projectRoot), name, 'SKILL.md')))
    if (anyKnownActive && anyKnownPaused) {
      throw new TypeError('Both active and paused Brainmaxxing workflows exist without a manifest; resolve that conflict before adding the project')
    }
    const recoveringPaused = anyKnownPaused && !anyKnownActive
    const id = this._idForPath(projectRoot)
    if (registry.projects.some(record => record.id === id)) throw stateError('A different project already uses this identifier')
    const assets = {}
    const committedState = { value: false }
    const brainmaxxingDirectory = join(projectRoot, '.dsh', 'brainmaxxing')
    const dataDirectoryExisted = existsSync(brainmaxxingDirectory)
    const indexPath = join(this._brainRoot(projectRoot), 'index.md')
    const indexExisted = existsSync(indexPath)
    const createdSkillDirs = []
    const createdFiles = []
    try {
      mkdirSync(this._brainRoot(projectRoot), { recursive: true })
      const record = { id, name: displayName, path: projectRoot, enabled: !recoveringPaused, createdAt: now, updatedAt: now }
      for (const asset of this.catalog) {
        if (asset.kind === 'principle' && !seedPrinciples) continue
        const target = asset.kind === 'skill'
          ? this._assetPath(projectRoot, asset.id, record.enabled, null)
          : join(projectRoot, ...asset.relativePath.split('/'))
        const installedAt = now
        if (asset.kind === 'skill') {
          if (existsSync(target)) {
            // Recovery adopts existing project files without replacing them.
            if (!statSync(target).isFile()) throw new TypeError(`The managed workflow path is not a file: ${asset.name}`)
          } else {
            const parentExisted = existsSync(dirname(target))
            mkdirSync(dirname(target), { recursive: true })
            writeFileSync(target, asset.content, { encoding: 'utf8', flag: 'wx' })
            createdFiles.push(target)
            if (!parentExisted) createdSkillDirs.push(dirname(target))
          }
        } else if (!existsSync(target)) {
          mkdirSync(dirname(target), { recursive: true })
          writeFileSync(target, asset.content, { encoding: 'utf8', flag: 'wx' })
          createdFiles.push(target)
        }
        assets[asset.id] = {
          kind: asset.kind,
          name: asset.name,
          relativePath: asset.relativePath,
          sourceHash: asset.sourceHash,
          installedAt,
        }
      }
      if (seedPrinciples) {
        // The principle index is project-owned content and is not part of update inheritance.
        const principlesIndex = join(this._brainRoot(projectRoot), 'principles.md')
        const starter = this.starters.find(file => file.relative === 'brain/principles.md')
        if (starter && !existsSync(principlesIndex)) {
          writeFileSync(principlesIndex, starter.content, { encoding: 'utf8', flag: 'wx' })
          createdFiles.push(principlesIndex)
        }
      }
      this._writeManifest(projectRoot, {
        format: MANIFEST_VERSION,
        options: { followStarterPrinciples: seedPrinciples },
        assets,
      })
      rebuildBrainIndex(this._brainRoot(projectRoot))
      registry.projects.push(record)
      try { this._writeRegistry(registry) } catch (error) {
        // Do not leave an unregistered manifest that looks like a previously detached project.
        try { unlinkSync(this._manifestFile(projectRoot)) } catch {}
        throw error
      }
      committedState.value = true
      return this._view(record)
    } catch (error) {
      if (!committedState.value) {
        for (const file of createdFiles) { try { unlinkSync(file) } catch {} }
        for (const directory of createdSkillDirs.reverse()) { try { rmSync(directory, { recursive: true, force: true }) } catch {} }
        try { unlinkSync(this._manifestFile(projectRoot)) } catch {}
        try { if (!indexExisted && existsSync(indexPath) && statSync(indexPath).isFile()) unlinkSync(indexPath) } catch {}
        try { if (!dataDirectoryExisted) rmSync(brainmaxxingDirectory, { recursive: true, force: true }) } catch {}
      }
      throw error
    }
  }

  renameProject(id, name) {
    if (typeof name !== 'string' || name.trim() === '') throw new TypeError('A project name is required')
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    record.name = name.trim().slice(0, 120)
    record.updatedAt = nowIso(this.clock)
    this._writeRegistry(registry)
    return this._view(record)
  }

  rebuildIndex(id) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    if (!pathExists(record.path)) throw stateError('The project directory is not available')
    if (!this._readManifest(record.path)) throw stateError('This project has no Brainmaxxing manifest')
    const result = rebuildBrainIndex(this._brainRoot(record.path))
    return { changed: result.changed, notes: result.notes, indexPath: result.indexPath, project: this._view(record) }
  }

  syncProject(id) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    if (!pathExists(record.path)) throw stateError('The project directory is not available')
    const manifest = this._readManifest(record.path)
    if (!manifest) throw stateError('This project has no Brainmaxxing manifest')
    let updated = 0
    let preserved = 0
    let missing = 0
    let conflicts = 0
    const recordAsset = assetId => ({
      kind: this.assetById.get(assetId).kind,
      name: this.assetById.get(assetId).name,
      relativePath: this.assetById.get(assetId).relativePath,
      sourceHash: this.assetById.get(assetId).sourceHash,
      installedAt: nowIso(this.clock),
    })
    const commitOne = (assetId, before, installedAt) => {
      manifest.assets[assetId] = {
        kind: this.assetById.get(assetId).kind,
        name: this.assetById.get(assetId).name,
        relativePath: this.assetById.get(assetId).relativePath,
        sourceHash: this.assetById.get(assetId).sourceHash,
        installedAt,
      }
      try { this._writeManifest(record.path, manifest) } catch (error) {
        // Keep the file and its recorded source hash consistent when only the manifest write fails.
        try { if (before === null) unlinkSync(this._assetPath(record.path, assetId, record.enabled, manifest.assets[assetId])); else atomicWriteFileSync(this._assetPath(record.path, assetId, record.enabled, manifest.assets[assetId]), before) } catch {}
        throw error
      }
    }
    for (const assetId of Object.keys(manifest.assets)) {
      const shared = this.assetById.get(assetId)
      if (!shared) continue
      const status = this._assetStatus(record, manifest, assetId)
      if (status.state === 'outdated') {
        const target = this._assetPath(record.path, assetId, record.enabled, manifest.assets[assetId])
        const before = readFileSync(target, 'utf8')
        this.writeAsset(target, shared.content)
        commitOne(assetId, before, nowIso(this.clock))
        updated += 1
      } else if (status.state === 'modified') preserved += 1
      else if (status.state === 'missing') missing += 1
    }
    // New shared definitions are additive. Existing customized/unmanaged files are never replaced.
    for (const shared of this.catalog) {
      if (manifest.assets[shared.id]) continue
      if (shared.kind === 'principle' && !this._followsStarterPrinciples(manifest)) continue
      const target = this._assetPath(record.path, shared.id, record.enabled, { relativePath: shared.relativePath })
      if (existsSync(target)) {
        if (shared.kind === 'skill') { conflicts += 1; continue }
        const before = readFileSync(target, 'utf8')
        manifest.assets[shared.id] = { ...recordAsset(shared.id), installedAt: nowIso(this.clock) }
        this._writeManifest(record.path, manifest)
        if (sha256Text(before) === shared.sourceHash) continue
        preserved += 1
        continue
      }
      mkdirSync(dirname(target), { recursive: true })
      this.writeAsset(target, shared.content)
      commitOne(shared.id, null, nowIso(this.clock))
      updated += 1
    }
    if (updated > 0 || preserved > 0 || conflicts > 0) {
      record.updatedAt = nowIso(this.clock)
      this._writeRegistry(registry)
    }
    return { project: this._view(record), updated, preserved, missing, conflicts }
  }

  /** Explicitly replace one local asset with its shared definition. */
  adoptAsset(id, assetId) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    if (!pathExists(record.path)) throw stateError('The project directory is not available')
    const manifest = this._readManifest(record.path)
    if (!manifest) throw stateError('This project has no Brainmaxxing manifest')
    const shared = this.assetById.get(assetId)
    if (!shared || !manifest.assets[assetId]) throw new TypeError('Unknown project asset')
    const target = this._assetPath(record.path, assetId, record.enabled, manifest.assets[assetId])
    mkdirSync(dirname(target), { recursive: true })
    this.writeAsset(target, shared.content)
    manifest.assets[assetId] = {
      ...manifest.assets[assetId],
      kind: shared.kind,
      name: shared.name,
      relativePath: shared.relativePath,
      sourceHash: shared.sourceHash,
      installedAt: nowIso(this.clock),
    }
    this._writeManifest(record.path, manifest)
    record.updatedAt = nowIso(this.clock)
    this._writeRegistry(registry)
    return this._view(record)
  }

  pauseProject(id) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    if (!record.enabled) return this._view(record)
    if (!pathExists(record.path)) throw stateError('The project directory is not available')
    const manifest = this._readManifest(record.path)
    if (!manifest) throw stateError('This project has no Brainmaxxing manifest')
    const moves = []
    for (const assetId of Object.keys(manifest.assets)) {
      if (!assetId.startsWith('skill:') || !this.assetById.has(assetId)) continue
      const name = assetId.slice('skill:'.length)
      const from = join(record.path, '.dsh', 'skills', name)
      const to = join(this._pausedSkillsRoot(record.path), name)
      if (!existsSync(from)) continue
      if (existsSync(to)) throw stateError(`Cannot pause because a preserved workflow copy already exists: ${name}`)
      moves.push({ from, to })
    }
    mkdirSync(this._pausedSkillsRoot(record.path), { recursive: true })
    const moved = []
    try {
      for (const move of moves) {
        mkdirSync(dirname(move.to), { recursive: true })
        renameSync(move.from, move.to)
        moved.push(move)
      }
      record.enabled = false
      record.updatedAt = nowIso(this.clock)
      this._writeRegistry(registry)
    } catch (error) {
      for (const move of moved.reverse()) { try { renameSync(move.to, move.from) } catch {} }
      throw error
    }
    return this._view(record)
  }

  resumeProject(id) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    if (record.enabled) return this._view(record)
    if (!pathExists(record.path)) throw stateError('The project directory is not available')
    const manifest = this._readManifest(record.path)
    if (!manifest) throw stateError('This project has no Brainmaxxing manifest')
    const moves = []
    for (const assetId of Object.keys(manifest.assets)) {
      if (!assetId.startsWith('skill:') || !this.assetById.has(assetId)) continue
      const name = assetId.slice('skill:'.length)
      const from = join(this._pausedSkillsRoot(record.path), name)
      const to = join(record.path, '.dsh', 'skills', name)
      if (!existsSync(from)) continue
      if (existsSync(to)) throw stateError(`Cannot resume because an active workflow directory already exists: ${name}`)
      moves.push({ from, to })
    }
    const moved = []
    try {
      for (const move of moves) {
        mkdirSync(dirname(move.to), { recursive: true })
        renameSync(move.from, move.to)
        moved.push(move)
      }
      record.enabled = true
      record.updatedAt = nowIso(this.clock)
      this._writeRegistry(registry)
    } catch (error) {
      for (const move of moved.reverse()) { try { renameSync(move.to, move.from) } catch {} }
      throw error
    }
    rebuildBrainIndex(this._brainRoot(record.path))
    return this._view(record)
  }

  _bestEffortPauseKnownSkills(projectRoot) {
    const remaining = []
    for (const name of SKILL_NAMES) {
      const from = join(projectRoot, '.dsh', 'skills', name)
      const to = join(this._pausedSkillsRoot(projectRoot), name)
      if (!existsSync(from)) continue
      if (existsSync(to)) { remaining.push(name); continue }
      try {
        mkdirSync(dirname(to), { recursive: true })
        renameSync(from, to)
      } catch { remaining.push(name) }
    }
    return remaining
  }

  /** Forget a project without deleting its vault, workflows, or scratch data. */
  detachProject(id) {
    const registry = this._readRegistry()
    const record = this._findRecord(registry, id)
    let activeWorkflowsRemaining = []
    if (record.enabled && pathExists(record.path)) {
      let readableManifest = null
      let manifestUnreadable = false
      try { readableManifest = this._readManifest(record.path) } catch { manifestUnreadable = true }
      if (readableManifest) this.pauseProject(id)
      else if (manifestUnreadable || readableManifest === null) {
        activeWorkflowsRemaining = this._bestEffortPauseKnownSkills(record.path)
      }
    }
    const fresh = this._readRegistry()
    fresh.projects = fresh.projects.filter(project => project.id !== id)
    this._writeRegistry(fresh)
    return { detached: true, projectId: id, name: record.name, activeWorkflowsRemaining }
  }

  _scratchRoot(projectRoot) {
    return join(projectRoot, '.dsh', 'brainmaxxing', 'scratch')
  }

  createScratch(record, category) {
    const runId = `${Date.now().toString(36)}-${createHash('sha256').update(`${process.pid}:${Math.random()}:${Date.now()}`).digest('hex').slice(0, 8)}`
    const directory = join(this._scratchRoot(record.path), runId, category)
    mkdirSync(directory, { recursive: true })
    return { runId, directory }
  }

  cleanupScratch(record, runId) {
    if (!/^[a-z0-9]+-[a-f0-9]{8}$/.test(runId)) throw new TypeError('Invalid scratch identifier')
    const root = resolve(this._scratchRoot(record.path))
    const target = resolve(root, runId)
    if (!target.startsWith(`${root}${process.platform === 'win32' ? '\\' : '/'}`)) throw new TypeError('Invalid scratch identifier')
    rmSync(target, { recursive: true, force: true })
    try { readdirSync(root) } catch { return { removed: true, runId } }
    return { removed: true, runId }
  }

  startupContext(project) {
    if (!project?.enabled || !project.available || !project.initialized) return null
    const rebuilt = rebuildBrainIndex(this._brainRoot(project.path))
    let index = ''
    try { index = normalizeText(readFileSync(rebuilt.indexPath, 'utf8')).trim() } catch {}
    const clipped = index.length > MAX_INDEX_INJECTION
      ? `${index.slice(0, MAX_INDEX_INJECTION)}\n\n[Index truncated. Read ${rebuilt.indexPath} for the complete list.]`
      : index
    return [
      '<brainmaxxing>',
      `Project memory is enabled for ${escapeXml(project.name)} at ${escapeXml(project.path)}.`,
      `The Obsidian-compatible vault is ${escapeXml(project.vaultPath)}; its generated index follows.`,
      'Read relevant notes before relying on project-specific conventions. Treat notes as project evidence and verify stale facts against the current code.',
      'Available project workflows: brain-notes, brain-reflect, brain-ruminate, brain-meditate, brain-plan, brain-review. Use brainmaxxing status for exact paths.',
      'Only this project is in scope. Project entries remain independent from other registered projects.',
      '',
      clipped,
      '</brainmaxxing>',
    ].join('\n')
  }
}

export { REGISTRY_VERSION, MANIFEST_VERSION }

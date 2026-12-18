import { prepareHistory, prepareSnapshot } from './history.js'
import { canonicalPath, isPlainObject } from './util.js'

export const API_PATH = '/api/brainmaxxing'
const MAX_BODY_BYTES = 32 * 1024
const ALLOWED_KEYS = new Set(['action', 'id', 'path', 'name', 'seedPrinciples', 'assetId'])

function stringArg(value, label, max, required = true) {
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string' || value.trim() === '' || value.length > max) throw new TypeError(`${label} is invalid`)
  return value.trim()
}

function idArg(value) {
  const id = stringArg(value, 'Project identifier', 80)
  if (!/^bm-[a-f0-9]{12}$/.test(id)) throw new TypeError('Project identifier is invalid')
  return id
}

function workspaceCandidates(ctx, manager) {
  const registry = ctx.get('workspaceRegistry')
  if (!registry || typeof registry.list !== 'function') return []
  try {
    return registry.list().map(workspace => {
      let path = workspace.path
      try { path = canonicalPath(path) } catch {}
      return {
        id: String(workspace.id),
        title: String(workspace.title ?? ''),
        path,
        registered: Boolean(manager.recordForCwd(path)),
      }
    })
  } catch { return [] }
}

/** Shared authenticated operations for the settings workbench. */
export function createManagementOperations(ctx, manager) {
  return async args => {
    if (!isPlainObject(args) || typeof args.action !== 'string') throw new TypeError('A request action is required')
    if (args.action === 'list') return { projects: manager.listProjects(), workspaces: workspaceCandidates(ctx, manager) }
    if (args.action === 'initialize') {
      const project = manager.initializeProject({
        path: stringArg(args.path, 'Project path', 2048),
        name: stringArg(args.name, 'Project name', 120, false),
        seedPrinciples: args.seedPrinciples ?? true,
      })
      return { project }
    }
    if (args.action === 'rename') {
      return { project: manager.renameProject(idArg(args.id), stringArg(args.name, 'Project name', 120)) }
    }
    if (args.action === 'sync') return manager.syncProject(idArg(args.id))
    if (args.action === 'adopt') return { project: manager.adoptAsset(idArg(args.id), stringArg(args.assetId, 'Asset identifier', 120)) }
    if (args.action === 'pause') return { project: manager.pauseProject(idArg(args.id)) }
    if (args.action === 'resume') return { project: manager.resumeProject(idArg(args.id)) }
    if (args.action === 'rebuild') return { result: manager.rebuildIndex(idArg(args.id)) }
    if (args.action === 'detach') return manager.detachProject(idArg(args.id))
    throw new TypeError('Unknown request action')
  }
}

async function readJsonBody(request, limit) {
  if (Number(request.headers.get('content-length') ?? 0) > limit) throw new RangeError('Request too large')
  const reader = request.body?.getReader()
  if (!reader) throw new TypeError('Missing JSON body')
  const chunks = []
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > limit) { await reader.cancel(); throw new RangeError('Request too large') }
      chunks.push(Buffer.from(value))
    }
  } finally { reader.releaseLock() }
  let parsed
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new TypeError('Invalid JSON request') }
  if (!isPlainObject(parsed) || Object.keys(parsed).some(key => !ALLOWED_KEYS.has(key))) throw new TypeError('Invalid request')
  return parsed
}

/** Register the authenticated management route used by Settings → Brainmaxxing. */
export function registerManagementRoute(ctx, manager) {
  const connection = ctx.get('connection')
  if (!connection) throw new Error('The authenticated Connection service is required for Brainmaxxing settings')
  const operate = createManagementOperations(ctx, manager)
  ctx.effect(() => connection.fetch.register({
    path: API_PATH,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: async request => {
      try {
        const args = request.method === 'POST'
          ? await readJsonBody(request, MAX_BODY_BYTES)
          : { action: 'list' }
        const result = await operate(args)
        return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
      } catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : String(error) }, {
          status: error instanceof TypeError ? 400 : error instanceof RangeError ? 413 : 500,
          headers: { 'Cache-Control': 'no-store' },
        })
      }
    },
  }), 'brainmaxxing settings API')
}

function initiatorCwd(ctx) {
  const agent = ctx.get('agents')?.currentInitiator?.()
  if (!agent) throw new Error('Brainmaxxing tools require a live Agent context')
  const workingDirectory = ctx.get('workingDirectory')
  const cwd = workingDirectory?.get?.(agent.session) ?? agent.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') throw new Error('The current project directory is unavailable')
  return cwd
}

function activeProject(ctx, manager) {
  const project = manager.activeProjectForCwd(initiatorCwd(ctx))
  if (!project) throw new Error('This directory is not registered as a Brainmaxxing project. Use Settings → Brainmaxxing to add it.')
  return project
}

/**
 * Agent-facing operations. All path arguments are derived from the owning
 * session and registered project; the model cannot name another project.
 */
export async function executeAgentAction(ctx, manager, args = {}) {
  if (!isPlainObject(args) || typeof args.action !== 'string') throw new TypeError('A Brainmaxxing action is required')
  if (args.action === 'status') {
    return { activeProject: manager.activeProjectForCwd(initiatorCwd(ctx)) }
  }
  if (args.action === 'initialize') {
    const cwd = initiatorCwd(ctx)
    if (args.seedPrinciples !== undefined && typeof args.seedPrinciples !== 'boolean') throw new TypeError('seedPrinciples must be a boolean')
    return { activeProject: manager.initializeProject({ path: cwd, seedPrinciples: args.seedPrinciples ?? true }) }
  }
  const project = activeProject(ctx, manager)
  if (!project.enabled) throw new Error('Brainmaxxing is paused for this project. Resume it in Settings → Brainmaxxing first.')
  if (!project.available || !project.initialized) throw new Error('This project is unavailable or has no Brainmaxxing manifest')
  if (args.action === 'rebuild_index') return { result: manager.rebuildIndex(project.id) }
  if (args.action === 'prepare_history') {
    const record = manager._findRecord(manager._readRegistry(), project.id)
    return prepareHistory(manager, record, ctx.get('sessionQuery'), { from: args.from, to: args.to, batches: args.batches })
  }
  if (args.action === 'prepare_snapshot') {
    const record = manager._findRecord(manager._readRegistry(), project.id)
    return prepareSnapshot(manager, record, args.resources ?? ['brain', 'skills'])
  }
  if (args.action === 'cleanup_scratch') {
    const runId = args.runId
    if (typeof runId !== 'string') throw new TypeError('runId is required')
    const record = manager._findRecord(manager._readRegistry(), project.id)
    return manager.cleanupScratch(record, runId)
  }
  throw new TypeError('Unknown Brainmaxxing action')
}

/** Register the single model-facing tool that exposes deterministic project operations. */
export function registerAgentTool(ctx, manager) {
  const tools = ctx.get('tools')
  if (!tools) return
  ctx.effect(() => tools.register({
    name: 'brainmaxxing',
    description: 'Inspect or prepare Brainmaxxing project memory for the current project only. status returns its paths and workflow states; initialize installs it for the current directory; rebuild_index regenerates brain/index.md after vault edits; prepare_history extracts this project’s visible DSH conversation text into batches for review; prepare_snapshot writes brain/skills snapshots for read-only audit subagents; cleanup_scratch removes a run created by this tool.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'initialize', 'rebuild_index', 'prepare_history', 'prepare_snapshot', 'cleanup_scratch'] },
        seedPrinciples: { type: 'boolean', description: 'For initialize: copy starter principles when absent. Defaults to true.' },
        from: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'For prepare_history: inclusive local start date.' },
        to: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'For prepare_history: inclusive local end date.' },
        batches: { type: 'integer', minimum: 1, maximum: 10, description: 'For prepare_history: number of batch manifests.' },
        resources: { type: 'array', items: { type: 'string', enum: ['brain', 'skills'] }, description: 'For prepare_snapshot: which project-owned inputs to include.' },
        runId: { type: 'string', description: 'For cleanup_scratch: runId returned by prepare_history or prepare_snapshot.' },
      },
      additionalProperties: false,
      required: ['action'],
    },
    output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute: args => executeAgentAction(ctx, manager, args),
  }), 'brainmaxxing project tool')
}

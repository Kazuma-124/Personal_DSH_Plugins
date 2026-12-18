import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { normalizeText, toPosix } from './util.js'

const MAX_CONVERSATIONS = 250

function textFromContent(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter(block => block && (block.type === 'text' || block.type === 'input_text' || block.type === 'output_text') && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
}

function cleanVisibleText(value) {
  return normalizeText(value)
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .trim()
}

/**
 * Extract only visible human and assistant text from a current model surface.
 * Plugin-injected context, reasoning blocks, tool input, and tool output are excluded.
 */
export function visibleConversation(surface) {
  const messages = []
  for (const event of surface?.events ?? []) {
    let role
    let text
    if (event.type === 'user/message') {
      const message = event.data?.message ?? event.data
      const sourceKind = message?.source?.kind ?? event.data?.source?.kind
      if (sourceKind !== 'user') continue
      role = 'USER'
      text = textFromContent(message?.content)
    } else if (event.type === 'assistant/message') {
      const message = event.data?.message ?? event.data
      const sourceKind = message?.source?.kind
      if (sourceKind && sourceKind !== 'model') continue
      role = 'ASSISTANT'
      text = textFromContent(message?.content)
    } else continue
    const clean = cleanVisibleText(text)
    if (clean.length <= 10) continue
    messages.push(`[${role}]: ${role === 'USER' ? clean.slice(0, 3000) : clean.slice(0, 800)}`)
  }
  return messages
}

function localDateBoundary(value, endOfDay) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError('Dates must use YYYY-MM-DD')
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new TypeError('Dates must use YYYY-MM-DD')
  return date.getTime()
}

function isPrimarySession(header) {
  return header?.origin !== 'subagent' && header?.origin !== 'side'
}

/** Export matching DSH history into bounded plain-text batches under the project's scratch directory. */
export async function prepareHistory(manager, record, sessionQuery, options = {}) {
  if (!sessionQuery || typeof sessionQuery.listSessions !== 'function' || typeof sessionQuery.readSurface !== 'function') {
    throw new Error('DSH session history is unavailable in this profile')
  }
  const { from, to, batches } = options
  if (from !== undefined && typeof from !== 'string') throw new TypeError('Dates must use YYYY-MM-DD')
  if (to !== undefined && typeof to !== 'string') throw new TypeError('Dates must use YYYY-MM-DD')
  const fromMs = localDateBoundary(from, false)
  const toMs = localDateBoundary(to, true)
  if (fromMs !== undefined && toMs !== undefined && fromMs > toMs) throw new TypeError('The from date must not be after the to date')
  if (batches !== undefined && (!Number.isInteger(batches) || batches < 1 || batches > 10)) throw new TypeError('batches must be an integer from 1 to 10')

  const records = await sessionQuery.listSessions()
  const eligible = []
  for (const session of records) {
    const header = session.header
    if (!header || !isPrimarySession(header) || typeof header.cwd !== 'string') continue
    if (manager.recordForCwd(header.cwd)?.id !== record.id) continue
    const created = Number(header.createdAt)
    if (fromMs !== undefined && created < fromMs) continue
    if (toMs !== undefined && created > toMs) continue
    eligible.push(session)
  }
  eligible.sort((left, right) => Number(right.header.createdAt) - Number(left.header.createdAt))
  const selected = eligible.slice(0, MAX_CONVERSATIONS)
  const extracted = []
  let skipped = 0
  for (const session of selected) {
    try {
      const surface = await sessionQuery.readSurface(session.header.id)
      const messages = visibleConversation(surface)
      if (messages.length >= 2) extracted.push({ id: String(session.header.id), messages })
    } catch { skipped += 1 }
  }
  const scratch = manager.createScratch(record, 'history')
  try {
    const conversationDirectory = join(scratch.directory, 'conversations')
    const batchDirectory = join(scratch.directory, 'batches')
    mkdirSync(conversationDirectory, { recursive: true })
    mkdirSync(batchDirectory, { recursive: true })
    const conversationFiles = []
    let totalChars = 0
    extracted.forEach((conversation, index) => {
      const safeId = conversation.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `session-${index}`
      const file = join(conversationDirectory, `${String(index).padStart(3, '0')}_${safeId}.txt`)
      const body = `${conversation.messages.join('\n\n')}\n`
      writeFileSync(file, body, 'utf8')
      totalChars += body.length
      conversationFiles.push(file)
    })
    const batchCount = batches ?? Math.max(1, Math.min(10, Math.ceil(extracted.length / 20) || 1))
    const batchSize = Math.max(1, Math.ceil(conversationFiles.length / batchCount))
    const batchFiles = []
    for (let index = 0; index < conversationFiles.length; index += batchSize) {
      const files = conversationFiles.slice(index, index + batchSize)
      const path = join(batchDirectory, `batch_${batchFiles.length + 1}.txt`)
      writeFileSync(path, `${files.join('\n')}\n`, 'utf8')
      batchFiles.push({ path, conversations: files.length })
    }
    return {
      runId: scratch.runId,
      directory: scratch.directory,
      conversationCount: extracted.length,
      files: conversationFiles,
      batches: batchFiles,
      totalChars,
      scannedSessions: eligible.length,
      truncatedSessions: Math.max(0, eligible.length - selected.length),
      skippedSessions: skipped,
    }
  } catch (error) {
    manager.cleanupScratch(record, scratch.runId)
    throw error
  }
}

function collectMarkdown(directory) {
  const files = []
  if (!existsSync(directory)) return files
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...collectMarkdown(path))
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(path)
  }
  return files.sort((left, right) => left.localeCompare(right, 'en'))
}

function delimited(files, root) {
  return files.map(file => `=== ${toPosix(relative(root, file))} ===\n${normalizeText(readFileSync(file, 'utf8')).trim()}\n`).join('\n')
}

/** Build bounded audit inputs for read-only reviewer subagents. */
export function prepareSnapshot(manager, record, resources = ['brain', 'skills']) {
  if (!Array.isArray(resources) || resources.length === 0 || resources.some(value => value !== 'brain' && value !== 'skills')) {
    throw new TypeError('resources must contain brain and/or skills')
  }
  const manifest = manager._readManifest(record.path)
  if (!manifest) throw new Error('This project has no Brainmaxxing manifest')
  const scratch = manager.createScratch(record, 'snapshot')
  try {
    const files = {}
    if (resources.includes('brain')) {
      const root = manager._brainRoot(record.path)
      const brainSnapshot = join(scratch.directory, 'brain.md')
      writeFileSync(brainSnapshot, delimited(collectMarkdown(root), root), 'utf8')
      files.brain = brainSnapshot
    }
    if (resources.includes('skills')) {
      const skillFiles = []
      for (const assetId of Object.keys(manifest.assets).sort()) {
        if (!assetId.startsWith('skill:') || !manager.assetById.has(assetId)) continue
        const file = manager._assetPath(record.path, assetId, record.enabled, manifest.assets[assetId])
        if (existsSync(file)) skillFiles.push(file)
      }
      const skillsSnapshot = join(scratch.directory, 'skills.md')
      const root = record.enabled ? join(record.path, '.dsh', 'skills') : join(record.path, '.dsh', 'brainmaxxing', 'paused-skills')
      writeFileSync(skillsSnapshot, delimited(skillFiles, root), 'utf8')
      files.skills = skillsSnapshot
    }
    return { runId: scratch.runId, directory: scratch.directory, files }
  } catch (error) {
    manager.cleanupScratch(record, scratch.runId)
    throw error
  }
}

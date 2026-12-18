import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'

/** Normalize text before hashing or writing so line endings do not look like customization. */
export function normalizeText(value) {
  return String(value).replace(/\r\n?/g, '\n')
}

/** Stable content hash used for inherited and customized asset detection. */
export function sha256Text(value) {
  return createHash('sha256').update(normalizeText(value), 'utf8').digest('hex')
}

/** Write a complete file through a same-directory rename so readers never see a partial value. */
export function atomicWriteFileSync(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.${randomBytes(5).toString('hex')}.tmp`
  try {
    writeFileSync(temporary, value, { encoding: 'utf8', flag: 'wx' })
    renameSync(temporary, file)
  } catch (error) {
    try { unlinkSync(temporary) } catch {}
    throw error
  }
}

/** Resolve symlinks when the path exists while retaining a usable absolute path for absent targets. */
export function canonicalPath(value) {
  const absolute = resolve(value)
  try { return realpathSync.native(absolute) } catch { return absolute }
}

/** True when candidate is root itself or lies below it, with filesystem-component boundaries. */
export function isPathInside(root, candidate) {
  const rel = relative(root, candidate)
  if (rel === '') return true
  if (isAbsolute(rel)) return false
  return rel !== '..' && !rel.startsWith(`..${sep}`)
}

/** Paths in persisted metadata always use forward slashes. */
export function toPosix(value) {
  return value.split(sep).join('/')
}

/** Reject arrays, null, and non-plain objects at HTTP and persisted-data boundaries. */
export function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Return a valid ISO timestamp, falling back to now for injected test clocks. */
export function nowIso(clock) {
  const value = clock()
  return new Date(value).toISOString()
}

/** Whether a path exists, without throwing for permission failures. */
export function pathExists(value) {
  try { return existsSync(value) } catch { return false }
}

/** Case-insensitive comparison on Windows and exact comparison elsewhere. */
export function pathKey(value) {
  const normalized = resolve(value)
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

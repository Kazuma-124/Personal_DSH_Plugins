import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeText, sha256Text } from './util.js'

export const SKILL_NAMES = [
  'brain-notes',
  'brain-reflect',
  'brain-ruminate',
  'brain-meditate',
  'brain-plan',
  'brain-review',
]

function read(url) {
  return normalizeText(readFileSync(url, 'utf8'))
}

/** Shared workflow definitions and starter principles shipped once with the plugin. */
export function loadCatalog(templateRoot) {
  const assets = []
  for (const name of SKILL_NAMES) {
    const file = join(templateRoot, 'skills', name, 'SKILL.md')
    if (!existsSync(file)) throw new Error(`Missing shared workflow template: ${name}`)
    const content = read(file)
    assets.push({
      id: `skill:${name}`,
      kind: 'skill',
      name,
      relativePath: `.dsh/skills/${name}/SKILL.md`,
      content,
      sourceHash: sha256Text(content),
    })
  }
  const principlesDir = join(templateRoot, 'starter', 'brain', 'principles')
  if (existsSync(principlesDir)) {
    const names = readdirSync(principlesDir).filter(name => name.endsWith('.md')).sort((a, b) => a.localeCompare(b, 'en'))
    for (const file of names) {
      const content = read(join(principlesDir, file))
      const name = file.slice(0, -3)
      assets.push({
        id: `principle:${name}`,
        kind: 'principle',
        name,
        relativePath: `brain/principles/${file}`,
        content,
        sourceHash: sha256Text(content),
      })
    }
  }
  return assets
}

/** A small always-available entry skill; project skills are installed separately per project. */
export function loadBootstrapSkill(templateRoot) {
  const file = join(templateRoot, 'bootstrap', 'SKILL.md')
  return read(file)
}

/** Files copied only when a vault does not already contain that path. */
export function starterFiles(templateRoot) {
  const starterRoot = join(templateRoot, 'starter')
  const files = []
  function visit(directory, relativeDirectory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const relative = relativeDirectory === '' ? entry.name : `${relativeDirectory}/${entry.name}`
      if (entry.isDirectory()) visit(join(directory, entry.name), relative)
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push({ relative, content: read(join(directory, entry.name)) })
      }
    }
  }
  const brainStarter = join(starterRoot, 'brain')
  if (existsSync(brainStarter)) visit(brainStarter, 'brain')
  return files.sort((left, right) => left.relative.localeCompare(right.relative, 'en'))
}

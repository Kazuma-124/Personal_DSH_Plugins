import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { inject, name, resolveDshHome } from '../index.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

test('manifest identifies one profile-level DSH bundle with a settings workbench and no external dependencies', () => {
  assert.equal(manifest.name, '@kazuma-124/dsh-brainmaxxing')
  assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  assert.match(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), new RegExp(`^## ${manifest.version.replaceAll('.', '\\.')} — `, 'm'))
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.dependencies, undefined)
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(manifest.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-settings', '@deepseek-ai/dsh-client-locale'])
  assert.match(manifest.engines.dsh, /0\.3\.0-rc\.4/)
  for (const key of ['index.js', 'client.js', 'icon.svg', 'cordis.patch.yml', 'README.md', 'CHANGELOG.md']) {
    assert.equal(existsSync(join(root, key)), true, `${key} should exist`)
  }
  for (const entry of Object.values(manifest.exports)) {
    if (entry.includes('*')) continue
    const target = join(root, entry.replace('./', ''))
    assert.equal(existsSync(target), true, `export target should exist: ${entry}`)
  }
  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /@kazuma-124\/dsh-brainmaxxing:workbench/)
  assert.match(patch, /"name": "@kazuma-124\/dsh-brainmaxxing"/)
  assert.equal(name, 'brainmaxxing')
  for (const dependency of ['connection', 'skills', 'agents', 'tools', 'sessionQuery']) assert.equal(inject.includes(dependency), true)
})

test('plugin metadata is complete in both locales and points to an original local icon', () => {
  for (const language of ['en', 'zh']) {
    const locale = JSON.parse(readFileSync(join(root, 'locale', `${language}.json`), 'utf8'))
    assert.equal(locale.meta.title.length > 3, true)
    assert.equal(locale.meta.description.length > 80, true)
    assert.notEqual(locale.meta.title, 'Untitled')
  }
  const icon = readFileSync(join(root, 'icon.svg'), 'utf8')
  assert.match(icon, /^<svg /)
  assert.match(icon, /viewBox="0 0 64 64"/)
  assert.doesNotMatch(icon, /<script|<image|href=|url\(/i)
  assert.match(icon, /currentColor/)
})

test('six managed workflows and the bootstrap skill have valid names and contain DSH-native operations only', () => {
  const skills = readdirSync(join(root, 'templates', 'skills')).sort()
  assert.deepEqual(skills, ['brain-meditate', 'brain-notes', 'brain-plan', 'brain-reflect', 'brain-review', 'brain-ruminate'])
  const files = [...skills.map(skill => join(root, 'templates', 'skills', skill, 'SKILL.md')), join(root, 'templates', 'bootstrap', 'SKILL.md')]
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const expected = file.replaceAll('\\', '/').includes('/bootstrap/') ? 'brainmaxxing' : file.replaceAll('\\', '/').split('/skills/')[1].split('/')[0]
    assert.match(source, /^---\n/)
    assert.match(source, new RegExp(`\\nname: ${expected}\\n`))
    assert.match(source, /\ndescription: >-/)
    assert.match(source, /brainmaxxing/)
    assert.doesNotMatch(source, /TaskCreate|TaskUpdate|AskUserQuestion|TeamCreate|find-skills|~\/\.claude|\/tmp|CLAUDE\.md/)
  }
})

test('client contributes only to the settings slot and never imports a Harness UI package', () => {
  const source = readFileSync(join(root, 'client.js'), 'utf8')
  assert.match(source, /id: '@kazuma-124\/dsh-brainmaxxing'/)
  assert.match(source, /name: 'settings\.section', id: 'brainmaxxing'/)
  assert.match(source, /const API = '\/api\/brainmaxxing'/)
  assert.match(source, /localeService\.subscribe/)
  assert.match(source, /localeService = ctx\.locale/)
  assert.doesNotMatch(source, /detachName/)
  assert.doesNotMatch(source, /require\('@deepseek-ai|import\s+.*@deepseek-ai|document\.body|createPortal|innerHTML/)
})

test('DSH home resolution uses explicit env first and otherwise the profile parent', () => {
  assert.equal(resolveDshHome({ DSH_HOME: 'C:/custom-home', DSH_PROFILE_DIR: 'D:/ignored' }).replaceAll('\\', '/'), 'C:/custom-home')
  assert.equal(resolveDshHome({ DSH_PROFILE_DIR: 'C:/placeholder/profiles/desktop' }).replaceAll('\\', '/'), 'C:/placeholder')
})

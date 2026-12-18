/**
 * Brainmaxxing for DeepSeek Harness: one profile-level plugin with a shared
 * workflow catalog and an independent, editable memory system per project.
 * @module @kazuma-124/dsh-brainmaxxing
 */
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBootstrapSkill } from './lib/assets.js'
import { registerAgentTool, registerManagementRoute } from './lib/interface.js'
import { ProjectManager } from './lib/project-manager.js'

const packageDirectory = dirname(fileURLToPath(import.meta.url))
const templateRoot = join(packageDirectory, 'templates')

export const name = 'brainmaxxing'
export const inject = ['connection', 'skills', 'agents', 'tools', 'sessionQuery']

/** Resolve the DSH data root used by the project registry. */
export function resolveDshHome(environment = process.env) {
  if (typeof environment.DSH_HOME === 'string' && environment.DSH_HOME.trim() !== '') return resolve(environment.DSH_HOME)
  if (typeof environment.DSH_PROFILE_DIR === 'string' && environment.DSH_PROFILE_DIR.trim() !== '') {
    return resolve(environment.DSH_PROFILE_DIR, '..', '..')
  }
  return join(homedir(), '.dsh')
}

function splitFrontmatter(raw) {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/)
  if (!match) throw new Error('Bootstrap skill is missing frontmatter')
  return match[2]
}

/** Mount the management route, bootstrap skill, agent tool and startup memory notice. */
export function apply(ctx) {
  const manager = new ProjectManager({ home: resolveDshHome(), templateRoot })
  registerManagementRoute(ctx, manager)
  registerAgentTool(ctx, manager)
  ctx.effect(() => ctx.skills.register({
    name: 'brainmaxxing',
    description: 'Set up, inspect, or prepare Brainmaxxing project memory for the current workspace. Use when the user asks about project memory, reflection, history mining, vault audit, or enabling Brainmaxxing.',
    content: splitFrontmatter(loadBootstrapSkill(templateRoot)),
    invocation: { modelInvocable: true, userInvocable: true },
  }), 'brainmaxxing bootstrap skill')

  ctx.on('agent/created', async ({ agent, source }) => {
    if (source !== 'startup') return
    if (agent?.session?.header?.origin === 'subagent' || agent?.session?.header?.origin === 'side') return
    try {
      const cwd = ctx.get('workingDirectory')?.get?.(agent.session) ?? agent.session?.header?.cwd
      if (typeof cwd !== 'string') return
      const project = manager.activeProjectForCwd(cwd)
      if (!project) return
      const text = manager.startupContext(project)
      if (!text) return
      await Promise.resolve(agent.inject({
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text }],
        source: { kind: 'brainmaxxing' },
      }))
    } catch (error) {
      ctx.logger?.warn?.(`brainmaxxing: could not inject project memory context: ${error instanceof Error ? error.message : String(error)}`)
    }
  })
}

export { ProjectManager }

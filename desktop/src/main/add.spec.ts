// Against the real engine, on a real workspace: the contract with `lore add` is what the Desktop must not get wrong.
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, expect, test } from 'vitest'
import { assetsFor, requireAssets } from '../../../engine/src/assets.ts'
import { generate } from '../../../engine/src/generate.ts'
import { parseNewArgs, resolveAnswers } from '../../../engine/src/questions.ts'
import { addApp } from './add.ts'
import { Projects } from './projects.ts'

let projects: Projects
let path = ''

beforeAll(async () => {
  const parent = mkdtempSync(join(tmpdir(), 'lore-desktop-add-'))
  const flags = [
    '--monorepo',
    '--single-tenant',
    '--single-language',
    '--languages',
    'en',
    '--no-mcp',
    '--sign-in',
    'password',
    '--no-email',
    '--no-social',
  ]

  // Generated with no install, which the workspace does not need for an app to be added to it.
  const { flags: parsed } = parseNewArgs(['spec-add', '--types', 'api,web', ...flags])
  const { target, warnings: _, ...answers } = await resolveAnswers(parsed, undefined, parent)
  await generate({
    ...requireAssets(assetsFor()),
    target,
    answers,
    install: false,
    childOutput: 'stderr',
  })
  path = target
  projects = new Projects(join(parent, 'projects.json'))
  projects.add(path)
}, 120_000)

test('adds a second web app, and the project read again lists it', async () => {
  let log = ''
  const result = await addApp(path, { type: 'web', name: 'backoffice' }, projects, {
    onLog: (chunk) => (log += chunk),
  })

  // A failure says what the engine answered, and the last of what it printed.
  expect(result, `${JSON.stringify(result)}\n${log.slice(-4000)}`).toMatchObject({ ok: true })
  if (!result.ok) return

  expect(result.project.config?.apps?.map((app) => app.name)).toEqual(['api', 'web', 'backoffice'])
  expect(existsSync(join(path, 'apps', 'backoffice', 'package.json'))).toBe(true)
}, 600_000)

test('a name the engine refuses comes back as invalid_app, with its message', async () => {
  const result = await addApp(path, { type: 'web', framework: 'astro', name: 'docs' }, projects)

  expect(result).toMatchObject({ ok: false, code: 'invalid_app' })
  if (!result.ok) expect(result.message).toContain('docs')
  expect(existsSync(join(path, 'apps', 'docs'))).toBe(false)
})

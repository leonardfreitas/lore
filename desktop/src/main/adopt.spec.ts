// Through the real engine, adopting real folders: `lore init` decides, and the Desktop only passes it answers.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { adoptionPrompt, adoptProject, detectProject } from './create.ts'
import { Projects } from './projects.ts'

let projects: Projects
let root = ''

function write(files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), text)
  }
}

beforeEach(() => {
  projects = new Projects(join(mkdtempSync(join(tmpdir(), 'lore-desktop-store-')), 'projects.json'))
  root = mkdtempSync(join(tmpdir(), 'lore-desktop-existing-'))
  write({
    'package.json': JSON.stringify({ name: 'shop', scripts: { dev: 'x', admin: 'y', lint: 'z' } }),
    'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
    'apps/server/package.json': JSON.stringify({ dependencies: { express: '5' } }),
    'apps/admin/package.json': JSON.stringify({ dependencies: { vite: '7', react: '19' } }),
    'apps/site/package.json': JSON.stringify({ dependencies: { next: '16', react: '19' } }),
    'AGENTS.md': '# Shop\n\nAlways use pnpm.\n',
  })
})

test('detects what a folder holds, and writes nothing', async () => {
  const result = await detectProject(root)

  expect(result.ok).toBe(true)
  if (!result.ok) return

  expect(result.detected).toMatchObject({
    name: 'shop',
    architecture: 'monorepo',
    apps: [
      { name: 'admin', type: 'web', framework: 'vite', path: 'apps/admin' },
      { name: 'server', type: 'api', path: 'apps/server', stack: 'Express' },
      { name: 'site', type: 'web', framework: 'next', path: 'apps/site' },
    ],
  })
  expect(result.detected.warnings).toHaveLength(1)
  expect(existsSync(join(root, '.lore'))).toBe(false)
})

test('a folder without a package.json comes back as not_a_project', async () => {
  const empty = mkdtempSync(join(tmpdir(), 'lore-desktop-empty-'))
  const result = await detectProject(empty)

  expect(result).toMatchObject({ ok: false, code: 'not_a_project' })
})

test('adopts with the form’s answers, each app where it was found, and returns the prompt', async () => {
  const result = await adoptProject(
    {
      path: root,
      apps: [
        { name: 'server', type: 'api' },
        { name: 'admin', type: 'web', framework: 'vite' },
        { name: 'site', type: 'web', framework: 'next' },
      ],
      architecture: 'monorepo',
      multiTenant: false,
      multiLanguage: false,
      languages: ['pt-BR'],
      mcp: false,
      signIn: ['password'],
      email: false,
      social: [],
    },
    projects,
  )

  expect(result.ok).toBe(true)
  if (!result.ok) return

  expect(result.project.config).toMatchObject({
    adopted: true,
    apps: [
      { name: 'server', type: 'api', path: 'apps/server' },
      { name: 'admin', type: 'web', framework: 'vite', path: 'apps/admin' },
      { name: 'site', type: 'web', framework: 'next', path: 'apps/site' },
    ],
  })
  expect(result.prompt).toBe(adoptionPrompt())
  expect(result.prompt).toContain('.lore/core/adoption.md')
  expect(result.warnings[0]).toMatch(/Express/)
  expect(projects.list().map((project) => project.path)).toEqual([result.project.path])
  expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toMatch(/Always use pnpm\.\n$/)

  // Adopted once, the folder refuses a second time.
  const again = await adoptProject(
    {
      path: root,
      apps: [{ name: 'server', type: 'api' }],
      architecture: 'monorepo',
      multiTenant: false,
      multiLanguage: false,
      languages: ['en'],
      mcp: false,
      signIn: ['password'],
      email: false,
      social: [],
    },
    projects,
  )

  expect(again).toMatchObject({ ok: false, code: 'already_lore' })
})

test('a Prumo project is refused, with the way to convert it', async () => {
  mkdirSync(join(root, '.prumo'))
  writeFileSync(join(root, '.prumo', 'config.json'), JSON.stringify({ prumo: '1.0.0' }))

  const result = await adoptProject(
    {
      path: root,
      apps: [{ name: 'server', type: 'api' }],
      architecture: 'monorepo',
      multiTenant: false,
      multiLanguage: false,
      languages: ['en'],
      mcp: false,
      signIn: ['password'],
      email: false,
      social: [],
    },
    projects,
  )

  expect(result).toMatchObject({ ok: false, code: 'prumo_project' })
  expect(result.ok === false && result.message).toContain('lore init')
  expect(existsSync(join(root, '.lore'))).toBe(false)
})

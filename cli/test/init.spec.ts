import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { entryAbove, writeContext } from '../../engine/src/context.ts'
import {
  ADOPTION_PROMPT,
  detect,
  type InitAsker,
  resolveAdoption,
  stackOf,
} from '../../engine/src/init.ts'

const cli = resolve(import.meta.dirname, '../src/cli.ts')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

function lore(args: string[], cwd: string) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' })

  return JSON.parse(result.stdout.trim())
}

const CONVENTIONS = [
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

async function write(root: string, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true })
    await writeFile(join(root, path), text)
  }
}

const manifest = (dependencies: Record<string, string>, extra: object = {}) =>
  JSON.stringify({ name: 'x', dependencies, ...extra })

describe('lore init', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-init-'))
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('reads each package as its most specific framework', () => {
    expect(stackOf({ dependencies: { expo: '1', 'react-native': '1' } })?.type).toBe('mobile')
    expect(stackOf({ dependencies: { next: '1', express: '1' } })).toMatchObject({
      type: 'web',
      framework: 'next',
      lore: true,
    })
    expect(stackOf({ devDependencies: { vite: '1' }, dependencies: { react: '1' } })).toMatchObject(
      {
        type: 'web',
        framework: 'vite',
      },
    )
    expect(stackOf({ dependencies: { vite: '1', vue: '1' } })).toMatchObject({
      stack: 'Vue',
      lore: false,
    })
    expect(stackOf({ dependencies: { react: '1' } })).toBeUndefined()
  })

  it('finds the apps of a workspace, skipping its libraries, and warns of a framework off the stack', async () => {
    await write(root, {
      'package.json': JSON.stringify({ name: '@acme/shop' }),
      'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n  - packages/*\n\ncatalog:\n  react: 19\n",
      'apps/server/package.json': manifest({ express: '5' }),
      'apps/site/package.json': manifest({ next: '16', react: '19' }),
      'packages/ui/package.json': manifest({ react: '19' }),
    })

    const detected = detect(root)

    expect(detected).toMatchObject({
      name: 'shop',
      architecture: 'monorepo',
      apps: [
        { name: 'server', type: 'api', path: 'apps/server', stack: 'Express' },
        { name: 'site', type: 'web', framework: 'next', path: 'apps/site', stack: 'Next.js' },
      ],
    })
    expect(detected.warnings).toHaveLength(1)
    expect(detected.warnings[0]).toMatch(/^apps\/server is built with Express/)
  })

  it("reads package.json's workspaces and a ** glob", async () => {
    await write(root, {
      'package.json': manifest({}, { workspaces: { packages: ['services/**'] } }),
      'services/backend/api/package.json': manifest({ fastify: '5' }),
    })

    expect(detect(root).apps).toEqual([
      { name: 'api', type: 'api', path: 'services/backend/api', stack: 'Fastify' },
    ])
  })

  it('reads a project of one app as alone, at its root', async () => {
    await write(root, { 'package.json': manifest({ vite: '7', react: '19' }) })

    expect(detect(root)).toMatchObject({
      architecture: 'alone',
      apps: [{ name: 'web', type: 'web', framework: 'vite', path: '.' }],
      warnings: [],
    })
  })

  it('refuses a directory without a package.json, pointing an empty one at lore new', async () => {
    expect(lore(['init'], root).error).toMatchObject({
      code: 'not_a_project',
      message: expect.stringContaining('lore new .'),
    })

    await write(root, { 'README.md': '# x\n' })
    expect(lore(['init'], root).error.message).toContain('No package.json here')
  })

  it('writes only context, keeps what AGENTS.md and CLAUDE.md said, and returns the prompt', async () => {
    await write(root, {
      'package.json': JSON.stringify({ name: 'shop' }),
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
      'apps/server/package.json': manifest({ express: '5' }),
      'apps/site/package.json': manifest({ next: '16', react: '19' }),
      'AGENTS.md': '# Shop\n\nAlways use pnpm.\n',
      'CLAUDE.md': 'Be brief.\n',
      '.context/INDEX.md': '# Ours\n',
    })

    const result = lore(['init', ...CONVENTIONS], root)

    expect(result.ok).toBe(true)
    expect(result.data.prompt).toBe(ADOPTION_PROMPT)
    expect(result.data.warnings[0]).toMatch(/Express/)

    const config = JSON.parse(await readFile(join(root, '.lore', 'config.json'), 'utf8'))

    expect(config).toMatchObject({
      adopted: true,
      architecture: 'monorepo',
      apps: [
        { name: 'server', type: 'api', path: 'apps/server' },
        { name: 'site', type: 'web', framework: 'next', path: 'apps/site' },
      ],
    })
    expect(existsSync(join(root, '.lore', 'core', 'adoption.md'))).toBe(true)
    expect(await readFile(join(root, '.lore', 'INDEX.md'), 'utf8')).toContain('core/adoption.md')

    const agents = await readFile(join(root, 'AGENTS.md'), 'utf8')

    expect(agents).toMatch(/^# Shop\n\nThis project's rules live in two places/)
    expect(agents).toContain('.lore/core/adoption.md')
    expect(agents.endsWith('\nAlways use pnpm.\n')).toBe(true)
    expect(await readFile(join(root, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n\nBe brief.\n')
    expect(await readFile(join(root, '.context', 'INDEX.md'), 'utf8')).toBe('# Ours\n')
    // Nothing the project runs was touched.
    expect(await readFile(join(root, 'apps', 'server', 'package.json'), 'utf8')).toBe(
      manifest({ express: '5' }),
    )

    expect(lore(['init', ...CONVENTIONS], root).error.code).toBe('already_lore')

    // Run again with .lore/ moved aside, the files keep the one pointer they have.
    await rm(join(root, '.lore'), { recursive: true })
    expect(lore(['init', ...CONVENTIONS], root).ok).toBe(true)
    expect(await readFile(join(root, 'AGENTS.md'), 'utf8')).toBe(agents)
    expect(await readFile(join(root, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n\nBe brief.\n')
  })

  it('places a type given as a flag where the app of that type was found', async () => {
    await write(root, {
      'package.json': JSON.stringify({ name: 'shop' }),
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
      'apps/server/package.json': manifest({ express: '5' }),
      'apps/site/package.json': manifest({ next: '16', react: '19' }),
    })

    const result = lore(
      [
        'init',
        '--types',
        'web',
        ...CONVENTIONS.filter((flag) => !['--sign-in', 'password'].includes(flag)),
      ],
      root,
    )

    expect(result.data.apps).toEqual([
      { name: 'web', type: 'web', framework: 'next', path: 'apps/site' },
    ])
    expect(result.data.architecture).toBe('monorepo')
    // The Express app is no longer part of the answer, so its warning is not either.
    expect(result.data.warnings).toEqual([])
  })

  it('places each named app where the app of that name was found, then by type', async () => {
    await write(root, {
      'package.json': JSON.stringify({ name: 'shop' }),
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
      'apps/admin/package.json': manifest({ vite: '7', react: '19' }),
      'apps/site/package.json': manifest({ next: '16', react: '19' }),
    })

    const result = lore(
      [
        'init',
        '--app',
        'site=web:next',
        '--app',
        'admin=web:vite',
        ...CONVENTIONS.filter((flag) => !['--sign-in', 'password'].includes(flag)),
      ],
      root,
    )

    expect(result.data.apps).toEqual([
      { name: 'site', type: 'web', framework: 'next', path: 'apps/site' },
      { name: 'admin', type: 'web', framework: 'vite', path: 'apps/admin' },
    ])
  })

  it('asks for --types when nothing was recognized and nobody can be asked', async () => {
    await write(root, { 'package.json': manifest({ lodash: '4' }) })

    expect(lore(['init', ...CONVENTIONS], root).error.code).toBe('needs_input')
    expect(lore(['init', '--types', 'api', '--alone', ...CONVENTIONS], root).data.apps).toEqual([
      { name: 'api', type: 'api' },
    ])
  })

  it('prints what it found, or the prompt, and writes nothing', async () => {
    await write(root, { 'package.json': manifest({ fastify: '5' }) })

    expect(lore(['init', '--detect'], root).data.apps).toEqual([
      { name: 'api', type: 'api', path: '.', stack: 'Fastify' },
    ])
    expect(lore(['init', '--prompt'], root).data).toEqual({ prompt: ADOPTION_PROMPT })
    expect(existsSync(join(root, '.lore'))).toBe(false)
  })

  it('makes add, db and clean refuse an adopted project', async () => {
    await write(root, { 'package.json': manifest({ fastify: '5' }) })
    lore(['init', '--types', 'api', '--alone', ...CONVENTIONS], root)

    for (const args of [['add', 'web'], ['db'], ['clean']]) {
      expect(lore(args, root).error).toMatchObject({
        code: 'adopted_project',
        message: expect.stringContaining('lore init'),
      })
    }
  })

  it('ships the adoption rule only to an adopted project', async () => {
    const answers = {
      name: 'fresh',
      types: ['api' as const],
      architecture: 'alone' as const,
      multiTenant: false,
      multiLanguage: false,
      languages: ['en' as const],
      mcp: false,
      signIn: ['password' as const],
      email: false,
      social: [],
    }

    await writeContext(knowledge, root, answers)

    expect(existsSync(join(root, '.lore', 'core', 'adoption.md'))).toBe(false)
    expect(await readFile(join(root, 'AGENTS.md'), 'utf8')).not.toContain('adoption.md')
  })
})

describe('lore init in a terminal', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-init-'))
    await write(root, { 'package.json': manifest({ astro: '5', react: '19' }) })
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  const flags = {
    types: undefined,
    apps: undefined,
    alone: false,
    monorepo: false,
    multiTenant: false,
    singleTenant: true,
    multiLanguage: false,
    singleLanguage: true,
    languages: 'en',
    mcp: false,
    noMcp: true,
    signIn: undefined,
    email: false,
    noEmail: true,
    social: undefined,
    noSocial: true,
  }

  const asker = (confirmed: boolean, asked: string[]) => {
    const partial: Pick<
      InitAsker,
      'confirmFound' | 'types' | 'framework' | 'introduceConventions'
    > = {
      confirmFound: async (found) => {
        asked.push(`found ${found.map((app) => app.stack).join()}`)
        return confirmed
      },
      types: async () => {
        asked.push('types')
        return ['web']
      },
      framework: async (app, initial) => {
        asked.push(`framework ${app} ${initial}`)
        return 'next'
      },
      introduceConventions: () => {
        asked.push('conventions')
      },
    }

    return partial as InitAsker
  }

  it('takes what it found once the developer confirms it', async () => {
    const asked: string[] = []
    const adoption = await resolveAdoption(root, flags, asker(true, asked))

    expect(asked).toEqual(['found Astro', 'conventions'])
    expect(adoption.apps).toEqual([{ name: 'web', type: 'web', framework: 'astro', path: '.' }])
  })

  it('asks the types and the framework, offering the one found, when it is wrong', async () => {
    const asked: string[] = []
    const adoption = await resolveAdoption(root, flags, asker(false, asked))

    expect(asked).toEqual(['found Astro', 'types', 'framework web astro', 'conventions'])
    expect(adoption.apps).toEqual([{ name: 'web', type: 'web', framework: 'next', path: '.' }])
  })
})

describe('entryAbove', () => {
  it("puts the pointer under the file's title, or first when it has none", () => {
    expect(entryAbove('P\n', '# T\n\nold\n')).toBe('# T\n\nP\n\nold\n')
    expect(entryAbove('P\n', 'old\n')).toBe('P\n\nold\n')
  })
})

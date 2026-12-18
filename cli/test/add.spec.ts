import { existsSync } from 'node:fs'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { addApp } from '../../engine/src/add.ts'
import { parseTypeEntry } from '../../engine/src/apps.ts'
import type { Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'
import { checkSums } from '../../engine/src/sums.ts'
import { cliVersion } from '../../engine/src/version.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

describe('lore add', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function workspace(answers: Partial<Answers> = {}) {
    root = await mkdtemp(join(tmpdir(), 'lore-add-'))
    const target = join(root, 'acme')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'acme',
        types: ['api', 'web'],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: true,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
        ...answers,
      },
    })

    return target
  }

  const read = (path: string) => readFile(path, 'utf8')
  const json = async (path: string) => JSON.parse(await read(path))
  // The type as `lore add` takes it: `web`, or `web:next` with its framework.
  const add = (cwd: string, type: string, name?: string, assets = { templates, knowledge }) =>
    addApp({ ...assets, cwd, ...parseTypeEntry(type, 'lore add'), name, install: false })

  it('adds a second web app beside the first, trusted by the api and sharing its contract', async () => {
    const target = await workspace()
    // The api moved since it was generated: the new app points at where it answers now.
    await writeFile(
      join(target, 'apps/api/.env'),
      (await read(join(target, 'apps/api/.env'))).replace(
        /^API_URL=.*$/m,
        'API_URL=http://localhost:3001',
      ),
    )

    const added = await add(join(target, 'apps/web'), 'web', 'backoffice')
    const app = join(target, 'apps/backoffice')

    expect(added).toMatchObject({ app: { name: 'backoffice', type: 'web' }, port: 5174, areas: [] })
    expect((await json(join(app, 'package.json'))).name).toBe('backoffice')
    expect((await json(join(app, 'package.json'))).dependencies['@app/api-contract']).toBe(
      'workspace:*',
    )
    expect(existsSync(join(app, 'src/api-contract'))).toBe(false)
    expect((await json(join(target, 'package.json'))).scripts.backoffice).toBe(
      'pnpm --filter backoffice dev',
    )
    expect(await read(join(app, '.env'))).toMatch(/^WEB_PORT=5174$/m)
    expect(await read(join(app, '.env'))).toMatch(/^VITE_API_URL=http:\/\/localhost:3001$/m)

    for (const file of ['.env', '.env.example']) {
      expect(await read(join(target, 'apps/api', file))).toMatch(
        /^WEB_ORIGIN=http:\/\/localhost:5173,http:\/\/localhost:5174$/m,
      )
    }

    expect((await json(join(target, '.lore/config.json'))).apps).toEqual([
      { name: 'api', type: 'api' },
      { name: 'web', type: 'web' },
      { name: 'backoffice', type: 'web', framework: 'vite' },
    ])
  })

  it('brings the areas a new type needs, and leaves the ones the team holds as they are', async () => {
    const target = await workspace()
    const edited = join(target, '.lore/core/naming.md')
    const rules = join(target, '.context/INDEX.md')
    await writeFile(edited, '# Naming\n\nOurs now.\n')
    await writeFile(rules, '# Project rules\n\n- [billing.md](billing.md): Billing\n')

    const added = await add(target, 'mobile')

    // Core gains how Jest tests, the client how Expo and NativeWind fulfil its rules, and the workspace how Expo
    // lives in one.
    expect(added.areas).toEqual(['core', 'client', 'mobile', 'monorepo'])
    expect(await read(edited)).toBe('# Naming\n\nOurs now.\n')
    expect(await read(rules)).toBe('# Project rules\n\n- [billing.md](billing.md): Billing\n')
    expect(await read(join(target, '.lore/INDEX.md'))).toContain('[base/mobile/')
    expect((await json(join(target, 'apps/mobile/app.json'))).expo.scheme).toBe('acme')
    expect(await read(join(target, 'AGENTS.md'))).toContain('# acme')
    // The sums take in what arrived, and the file the team wrote into .lore/ still shows.
    expect(
      checkSums(join(target, '.lore'), 'project').map(({ code, path }) => [code, path]),
    ).toEqual([['added', '.lore/core/naming.md']])
  })

  it('writes a new app of a workspace of one language in that language, with no languages of its own', async () => {
    const target = await workspace({ multiLanguage: false, languages: ['es-419'] })

    await add(target, 'web', 'portal')

    expect(existsSync(join(target, 'apps/portal/src/i18n'))).toBe(false)
    expect(existsSync(join(target, 'packages/i18n'))).toBe(false)
    expect(await read(join(target, 'apps/portal/src/features/auth/sign-in-form.tsx'))).toContain(
      'Contraseña',
    )
  })

  it('gives a workspace without one an api that trusts its web apps and sets its database up first', async () => {
    const target = await workspace({ types: ['web'] })

    await add(target, 'api', 'server')

    expect(await read(join(target, 'apps/server/.env'))).toMatch(
      /^WEB_ORIGIN=http:\/\/localhost:5173$/m,
    )
    expect(await read(join(target, 'apps/server/.env'))).toMatch(/^JWT_SECRET=[\w-]{43}$/m)
    expect((await json(join(target, 'package.json'))).scripts.dev).toMatch(
      /^node apps\/server\/scripts\/database\.mjs --check && /,
    )
    expect(existsSync(join(target, '.lore/base/api'))).toBe(true)
  })

  it('gives an api workspace its first web app, its contract package and one trusted origin', async () => {
    const target = await workspace({ types: ['api'] })

    await add(target, 'web', 'portal')

    expect(existsSync(join(target, 'packages/api-contract/src'))).toBe(true)
    expect(existsSync(join(target, 'apps/portal/src/api-contract'))).toBe(false)
    for (const file of ['.env', '.env.example']) {
      expect(await read(join(target, 'apps/api', file))).toMatch(
        /^WEB_ORIGIN=http:\/\/localhost:5173$/m,
      )
    }
  })

  it('lets a first web app on Next replace the origin the api trusted by default', async () => {
    const target = await workspace({ types: ['api'] })

    await add(target, 'web:next', 'portal')

    expect(await read(join(target, 'apps/portal/.env'))).toMatch(/^WEB_PORT=3200$/m)
    expect(await read(join(target, 'apps/portal/.env'))).toMatch(
      /^NEXT_PUBLIC_API_URL=http:\/\/localhost:3000$/m,
    )
    expect((await json(join(target, '.lore/config.json'))).apps).toContainEqual({
      name: 'portal',
      type: 'web',
      framework: 'next',
    })
    for (const file of ['.env', '.env.example']) {
      expect(await read(join(target, 'apps/api', file))).toMatch(
        /^WEB_ORIGIN=http:\/\/localhost:3200$/m,
      )
    }
  })

  it('refuses what it cannot add, before writing anything', async () => {
    const target = await workspace()
    const config = join(target, '.lore/config.json')
    const before = await read(join(target, 'package.json'))

    await expect(add(target, 'api', 'worker')).rejects.toMatchObject({ code: 'invalid_app' })
    await expect(add(target, 'web')).rejects.toMatchObject({ code: 'invalid_app' })
    expect(() => parseTypeEntry('site', 'lore add', 'invalid_app')).toThrow('site became web:next')

    await writeFile(config, (await read(config)).replace(cliVersion(), '0.6.99'))
    await expect(add(target, 'web:next', 'blog')).rejects.toMatchObject({
      code: 'version_mismatch',
      message: expect.stringContaining('Lore 0.6.99'),
    })

    await expect(add(target, 'web:next', 'blog')).rejects.toMatchObject({
      message: expect.stringContaining('`lore sync`'),
    })

    expect(await read(join(target, 'package.json'))).toBe(before)
  })

  it('refuses an alone project', async () => {
    const target = await workspace({ types: ['web'], architecture: 'alone' })

    await expect(add(target, 'web:next', 'blog')).rejects.toMatchObject({ code: 'not_a_workspace' })
  })

  it('puts the workspace back as it was when a step fails halfway', async () => {
    const target = await workspace()
    // A knowledge base with no rule for the web fails at the last step, after every other file was written.
    const broken = join(root, 'knowledge')
    await cp(knowledge, broken, { recursive: true })
    await rm(join(broken, 'defaults/web'), { recursive: true })
    await rm(join(broken, 'features/languages/web'), { recursive: true, force: true })

    const files = [
      'package.json',
      'pnpm-workspace.yaml',
      '.lore/INDEX.md',
      '.lore/config.json',
      'apps/api/.env',
      'apps/api/.env.example',
    ]
    const before = await Promise.all(files.map((file) => read(join(target, file))))

    await expect(
      add(target, 'web:next', 'blog', { templates, knowledge: broken }),
    ).rejects.toThrow()

    expect(await Promise.all(files.map((file) => read(join(target, file))))).toEqual(before)
    expect(existsSync(join(target, 'apps/blog'))).toBe(false)
    expect(existsSync(join(target, '.lore/libs/next'))).toBe(false)
  })
})

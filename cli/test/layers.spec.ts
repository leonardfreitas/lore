import { existsSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { type Answers, growContext } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

async function markdown(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true, recursive: true })

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
}

describe('the rules split into layers', () => {
  it("has a rule for every library's file: a library repeats the path of the rule it fulfils", async () => {
    const libraries = join(knowledge, 'libs')
    const features = (await readdir(join(knowledge, 'features'))).map((name) => `features/${name}`)

    for (const library of await readdir(libraries)) {
      for (const file of await markdown(join(libraries, library))) {
        const fulfils = ['base', 'defaults', ...features].some((layer) =>
          existsSync(join(knowledge, layer, file)),
        )

        expect(fulfils, `libs/${library}/${file}`).toBe(true)
      }
    }
  })

  it('keeps every feature in folders named after a feature the engine knows', async () => {
    const context = await readFile(
      resolve(import.meta.dirname, '../../engine/src/context.ts'),
      'utf8',
    )

    for (const feature of await readdir(join(knowledge, 'features'))) {
      expect(context, `features/${feature}`).toMatch(new RegExp(`^  ${feature}: `, 'm'))
    }
  })

  describe('in a project', () => {
    let root = ''

    afterEach(async () => {
      if (root !== '') await rm(root, { recursive: true, force: true })
      root = ''
    })

    it('arrive each in its own place, and the index keeps a subject together, the base first', async () => {
      root = await mkdtemp(join(tmpdir(), 'lore-layers-'))
      const target = join(root, 'acme')
      const answers: Answers = {
        name: 'acme',
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        architecture: 'alone',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      }

      await generate({ templates, knowledge, target, install: false, answers })

      const index = await readFile(join(target, '.lore/INDEX.md'), 'utf8')
      const transactions = index
        .split('\n')
        .filter((line) => line.includes('/transactions.md]'))
        .map((line) => line.slice(3, line.indexOf(']')))

      expect(existsSync(join(target, '.lore/database'))).toBe(false)
      expect(transactions).toEqual([
        'base/database/transactions.md',
        'defaults/database/transactions.md',
        'libs/mikroorm/database/transactions.md',
      ])
      expect(index.indexOf('base/database/entities.md')).toBeLessThan(
        index.indexOf('base/database/migrations.md'),
      )
      // Only the features it has and the libraries its templates use.
      expect(index).toContain('[features/auth/api/auth.md]')
      expect(index).toContain('[libs/vitest/core/testing.md]')
      expect(index).not.toContain('features/languages/')
      expect(index).not.toContain('features/workers/')
      expect(index).not.toContain('libs/jest/')
      expect(index).not.toContain('libs/shadcn/')
    })

    it("gives a framework's file for a feature only to a project that has the feature", async () => {
      root = await mkdtemp(join(tmpdir(), 'lore-layers-'))
      const answers: Answers = {
        name: 'acme',
        types: ['web'],
        apps: [{ name: 'web', type: 'web', framework: 'next' }],
        architecture: 'alone',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      }

      await generate({ templates, knowledge, target: join(root, 'one'), install: false, answers })
      await generate({
        templates,
        knowledge,
        target: join(root, 'several'),
        install: false,
        answers: { ...answers, multiLanguage: true, languages: ['en', 'pt-BR'] },
      })

      expect(existsSync(join(root, 'one/.lore/libs/next/web/rendering.md'))).toBe(true)
      expect(existsSync(join(root, 'one/.lore/libs/next/web/languages.md'))).toBe(false)
      expect(existsSync(join(root, 'several/.lore/libs/next/web/languages.md'))).toBe(true)
      expect(existsSync(join(root, 'one/.lore/libs/expo'))).toBe(false)
    })

    it('gives Amazon SES, its rule and its package, only to a project that sends mail', async () => {
      root = await mkdtemp(join(tmpdir(), 'lore-layers-'))
      const answers: Answers = {
        name: 'acme',
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        architecture: 'alone',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      }

      await generate({ templates, knowledge, target: join(root, 'quiet'), install: false, answers })
      await generate({
        templates,
        knowledge,
        target: join(root, 'mail'),
        install: false,
        answers: { ...answers, email: true },
      })
      const pkg = async (path: string) => JSON.parse(await readFile(join(root, path), 'utf8'))

      expect(existsSync(join(root, 'mail/.lore/libs/ses/api/mailer.md'))).toBe(true)
      expect(existsSync(join(root, 'mail/src/infra/email/ses-mailer.adapter.ts'))).toBe(true)
      expect((await pkg('mail/package.json')).dependencies['@aws-sdk/client-sesv2']).toBeDefined()
      expect(existsSync(join(root, 'quiet/.lore/libs/ses'))).toBe(false)
      expect(existsSync(join(root, 'quiet/src/infra/email'))).toBe(false)
      expect(
        (await pkg('quiet/package.json')).dependencies['@aws-sdk/client-sesv2'],
      ).toBeUndefined()
    })

    it("gives the base's rule on tenants, and the tenancy feature, only to a multi-tenant project", async () => {
      root = await mkdtemp(join(tmpdir(), 'lore-layers-'))
      const answers: Answers = {
        name: 'acme',
        types: ['api', 'web'],
        apps: [
          { name: 'api', type: 'api' },
          { name: 'web', type: 'web', framework: 'vite' },
        ],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      }
      const tenant = 'Take the active tenant from the session'

      await generate({ templates, knowledge, target: join(root, 'one'), install: false, answers })
      await generate({
        templates,
        knowledge,
        target: join(root, 'many'),
        install: false,
        answers: { ...answers, multiTenant: true },
      })
      const read = (path: string) => readFile(join(root, path), 'utf8')

      expect(await read('one/.lore/base/api/authorization.md')).not.toContain(tenant)
      expect(await read('one/.lore/base/api/authorization.md')).not.toContain('lore:')
      expect(existsSync(join(root, 'one/.lore/features/tenancy'))).toBe(false)
      expect(await read('many/.lore/base/api/authorization.md')).toContain(tenant)
      expect(await read('many/.lore/base/client/data.md')).toContain('Never send the tenant')
      expect(existsSync(join(root, 'many/.lore/features/tenancy/api/isolation.md'))).toBe(true)
      expect(existsSync(join(root, 'many/.lore/features/tenancy/client/tenancy.md'))).toBe(true)
      // The monorepo's rules, split as the rest: a framework's file only for a framework the project uses.
      expect(existsSync(join(root, 'one/.lore/base/monorepo/dependencies.md'))).toBe(true)
      expect(existsSync(join(root, 'one/.lore/libs/pnpm/monorepo/tasks.md'))).toBe(true)
      expect(existsSync(join(root, 'one/.lore/libs/vite/monorepo/tasks.md'))).toBe(true)
      expect(existsSync(join(root, 'one/.lore/libs/next/monorepo'))).toBe(false)
      expect(existsSync(join(root, 'one/.lore/libs/expo/monorepo'))).toBe(false)
    })

    it("gives an area it already has the part of a feature it gains, and keeps the team's edits", async () => {
      root = await mkdtemp(join(tmpdir(), 'lore-layers-'))
      const target = join(root, 'acme')
      const answers: Answers = {
        name: 'acme',
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      }

      await generate({ templates, knowledge, target, install: false, answers })
      await writeFile(join(target, '.lore/base/api/routes.md'), '# Ours\n')

      const arrived = await growContext(knowledge, target, {
        ...answers,
        types: ['api', 'worker'],
        apps: [...(answers.apps ?? []), { name: 'jobs', type: 'worker', framework: 'vps' }],
      })

      expect(arrived).toEqual(['api', 'worker'])
      expect(existsSync(join(target, '.lore/libs/croner/worker/deploying.md'))).toBe(true)
      expect(existsSync(join(target, '.lore/libs/aws-sam'))).toBe(false)
      expect(existsSync(join(target, '.lore/features/workers/api/internal-routes.md'))).toBe(true)
      expect(await readFile(join(target, '.lore/base/api/routes.md'), 'utf8')).toBe('# Ours\n')
      expect(await readFile(join(target, '.lore/INDEX.md'), 'utf8')).toContain(
        '[features/workers/api/internal-routes.md]',
      )
    })
  })
})

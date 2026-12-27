import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { addApp } from '../../engine/src/add.ts'
import { planClean } from '../../engine/src/clean.ts'
import { apiPath } from '../../engine/src/database.ts'
import { generate } from '../../engine/src/generate.ts'
import { flagsFor } from '../../engine/src/sync.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

const read = (path: string) => readFile(path, 'utf8')
const json = async (path: string) => JSON.parse(await read(path))
const envLine = (text: string, key: string) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1]

describe('a workspace of several APIs', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  // An API that signs people in, a web app and a worker beside it, and a basic API after it.
  async function workspace(): Promise<string> {
    root = await mkdtemp(join(tmpdir(), 'lore-apis-'))
    const target = join(root, 'acme')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'acme',
        types: ['api', 'web', 'worker'],
        apps: [
          { name: 'api', type: 'api' },
          { name: 'web', type: 'web', framework: 'vite' },
          { name: 'billing', type: 'api' },
          { name: 'jobs', type: 'worker', framework: 'lambda' },
        ],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: true,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      },
    })

    return target
  }

  it('signs people in on the first API alone, each with its own port, database and container', async () => {
    const target = await workspace()
    const api = join(target, 'apps/api')
    const billing = join(target, 'apps/billing')
    const billingEnv = await read(join(billing, '.env.example'))

    expect(existsSync(join(api, 'src/domain/auth'))).toBe(true)
    expect(existsSync(join(billing, 'src/domain/auth'))).toBe(false)
    expect((await json(join(billing, 'package.json'))).dependencies.jose).toBeUndefined()
    expect(envLine(billingEnv, 'PORT')).toBe('3001')
    expect(envLine(billingEnv, 'POSTGRES_PORT')).toBe('5433')
    expect(envLine(billingEnv, 'JWT_SECRET')).toBeUndefined()
    expect(envLine(await read(join(billing, '.env')), 'JWT_SECRET')).toBeUndefined()
    // Every API trusts the web apps; only the first signs them in, holds the token and is the clients' address.
    expect(envLine(billingEnv, 'WEB_ORIGIN')).toBe('http://localhost:5173')
    expect(envLine(await read(join(api, '.env.example')), 'WORKER_TOKEN')).toBeDefined()
    expect(envLine(await read(join(target, 'apps/web/.env')), 'VITE_API_URL')).toBe(
      'http://localhost:3000',
    )
    expect(await read(join(api, 'docker-compose.yml'))).toMatch(/^name: acme$/m)
    expect(await read(join(billing, 'docker-compose.yml'))).toMatch(/^name: acme-billing$/m)
    expect((await json(join(target, 'package.json'))).scripts.dev).toBe(
      'node apps/api/scripts/database.mjs --check && node apps/billing/scripts/database.mjs --check && node scripts/ports.mjs --all -- pnpm -r --parallel dev',
    )
  })

  it('gives each basic API a token of its own, which the first API holds beside its address', async () => {
    const target = await workspace()
    const api = join(target, 'apps/api')
    const billing = join(target, 'apps/billing')
    const token = envLine(await read(join(billing, '.env')), 'SERVICE_TOKEN')

    expect(token).toMatch(/^[\w-]{43}$/)
    expect(envLine(await read(join(billing, '.env.example')), 'SERVICE_TOKEN')).toBe(
      'replace-this-with-at-least-32-characters',
    )
    expect(envLine(await read(join(api, '.env')), 'BILLING_TOKEN')).toBe(token)
    expect(envLine(await read(join(api, '.env')), 'BILLING_URL')).toBe('http://localhost:3001')
    expect(envLine(await read(join(api, '.env.example')), 'BILLING_TOKEN')).toBe(
      'replace-this-with-at-least-32-characters',
    )
    expect(envLine(await read(join(api, '.env.example')), 'SERVICE_TOKEN')).toBeUndefined()
    expect(existsSync(join(api, 'src/infra/http/hooks/service-token.hook.ts'))).toBe(false)
    expect(existsSync(join(billing, 'src/infra/http/hooks/service-token.hook.ts'))).toBe(true)
    // Neither a client nor a worker learns where a basic API is.
    for (const app of ['web', 'jobs']) {
      expect(await read(join(target, 'apps', app, '.env'))).not.toContain('BILLING_')
    }
  })

  it('adds another basic API on the next free ports, and lore db finds the API it is run in', async () => {
    const target = await workspace()
    const added = await addApp({
      templates,
      knowledge,
      cwd: target,
      type: 'api',
      name: 'reports',
      install: false,
    })
    const reports = join(target, 'apps/reports')
    const env = await read(join(reports, '.env.example'))

    expect(added.port).toBe(3002)
    expect(envLine(env, 'POSTGRES_PORT')).toBe('5434')
    expect(envLine(await read(join(target, 'apps/api/.env')), 'REPORTS_URL')).toBe(
      'http://localhost:3002',
    )
    expect(envLine(await read(join(target, 'apps/api/.env')), 'REPORTS_TOKEN')).toBe(
      envLine(await read(join(reports, '.env')), 'SERVICE_TOKEN'),
    )
    expect(existsSync(join(reports, 'src/domain/auth'))).toBe(false)
    expect(await read(join(reports, 'docker-compose.yml'))).toMatch(/^name: acme-reports$/m)
    expect((await json(join(target, 'package.json'))).scripts.dev).toContain(
      'node apps/reports/scripts/database.mjs --check && ',
    )

    expect(apiPath(target)).toBe(join(target, 'apps/api'))
    expect(apiPath(target, join(reports, 'src'))).toBe(reports)
  })

  it('gives the wiring of a basic API only to a workspace of several, lore add included', async () => {
    const target = await workspace()
    const wiring = '.lore/features/apis/api/wiring.md'

    expect(existsSync(join(target, wiring))).toBe(true)
    expect(await read(join(target, '.lore/INDEX.md'))).toContain('features/apis/api/wiring.md')

    const alone = join(root, 'one')
    await generate({
      templates,
      knowledge,
      target: alone,
      install: false,
      answers: {
        name: 'one',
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
      },
    })

    expect(existsSync(join(alone, '.lore/features/apis'))).toBe(false)
    expect(await read(join(alone, '.lore/base/monorepo/dependencies.md'))).toContain(
      "Never let an app read or write another app's database.",
    )

    await addApp({ templates, knowledge, cwd: alone, type: 'api', name: 'billing', install: false })

    expect(existsSync(join(alone, wiring))).toBe(true)
  })

  it('cleans the database setup of every API', async () => {
    const target = await workspace()

    for (const name of ['api', 'billing']) {
      const env = join(target, 'apps', name, '.env')
      await writeFile(
        env,
        (await read(env)).replace(/^DATABASE_URL=MISSING$/m, 'DATABASE_URL=postgresql://x/y'),
      )
    }

    const plan = await planClean({ cwd: target, templates, force: false })

    expect(plan.items.filter((item) => item.id === 'api-database-script')).toHaveLength(2)

    await plan.apply()

    expect((await json(join(target, 'package.json'))).scripts.dev).toBe(
      'node scripts/ports.mjs --all -- pnpm -r --parallel dev',
    )
    expect(existsSync(join(target, 'apps/billing/scripts/database.mjs'))).toBe(false)
  })
})

describe('lore sync of several APIs', () => {
  it('keeps the first API first, however the others are named', () => {
    expect(
      flagsFor({
        types: ['api'],
        apps: [
          { name: 'core', type: 'api' },
          { name: 'api', type: 'api' },
        ],
        architecture: 'monorepo',
        multiTenant: false,
      }),
    ).toEqual(['--app', 'core=api', '--app', 'api=api', '--monorepo', '--single-tenant'])
  })
})

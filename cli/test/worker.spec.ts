import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { addApp } from '../../engine/src/add.ts'
import { type App, parseTypeEntry } from '../../engine/src/apps.ts'
import type { Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const TOKEN = /^WORKER_TOKEN=(.*)$/m

describe('a worker', () => {
  let root = ''

  afterEach(async () => {
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  async function workspace(apps: App[]) {
    root = await mkdtemp(join(tmpdir(), 'lore-worker-'))
    const target = join(root, 'acme')
    const answers: Answers = {
      name: 'acme',
      types: [...new Set(apps.map((app) => app.type))],
      apps,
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

    return target
  }

  const read = (path: string) => readFile(path, 'utf8')

  it('is a type with a kind, Lambda unless it says otherwise', () => {
    expect(parseTypeEntry('worker', 'test')).toEqual({ type: 'worker' })
    expect(parseTypeEntry('worker:lambda', 'test')).toEqual({ type: 'worker', framework: 'lambda' })
    expect(parseTypeEntry('worker:vps', 'test')).toEqual({ type: 'worker', framework: 'vps' })
    expect(() => parseTypeEntry('worker:fargate', 'test')).toThrow(/worker:lambda/)
  })

  it('sits beside the api, shares one token with it, runs its job from the root, and brings its areas', async () => {
    const target = await workspace([
      { name: 'api', type: 'api' },
      { name: 'jobs', type: 'worker', framework: 'lambda' },
    ])
    const api = await read(join(target, 'apps/api/.env'))
    const worker = await read(join(target, 'apps/jobs/.env'))

    expect(TOKEN.exec(api)?.[1]).toMatch(/^[\w-]{40,}$/)
    expect(TOKEN.exec(worker)?.[1]).toBe(TOKEN.exec(api)?.[1])
    expect(TOKEN.exec(await read(join(target, 'apps/api/.env.example')))?.[1]).toBe(
      'replace-this-with-at-least-32-characters',
    )
    expect(JSON.parse(await read(join(target, 'package.json'))).scripts.jobs).toBe(
      'pnpm --filter jobs invoke',
    )
    expect(existsSync(join(target, 'apps/jobs/template.yaml'))).toBe(true)
    expect(existsSync(join(target, 'apps/jobs/src/i18n'))).toBe(false)
    expect(existsSync(join(target, 'packages/api-contract'))).toBe(false)
    expect(existsSync(join(target, '.lore/features/workers/worker/worker.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/libs/aws-sam/worker/deploying.md'))).toBe(true)
  })

  it('joins a workspace later with the token the api already holds', async () => {
    const target = await workspace([
      { name: 'api', type: 'api' },
      { name: 'web', type: 'web', framework: 'vite' },
    ])
    const before = await read(join(target, 'apps/api/.env'))

    expect(TOKEN.test(before)).toBe(false)

    const added = await addApp({
      templates,
      knowledge,
      cwd: target,
      ...parseTypeEntry('worker', 'lore add'),
      name: 'jobs',
      install: false,
    })
    const api = await read(join(target, 'apps/api/.env'))

    expect(added).toMatchObject({ app: { name: 'jobs', type: 'worker', framework: 'lambda' } })
    expect(added.port).toBeUndefined()
    expect(TOKEN.exec(await read(join(target, 'apps/jobs/.env')))?.[1]).toBe(TOKEN.exec(api)?.[1])
    // The api gains the routes only a worker calls.
    expect(added.areas).toEqual(['api', 'worker'])
  })

  it('runs on a host of its own as a vps, with its image and its area, beside a lambda', async () => {
    const target = await workspace([
      { name: 'api', type: 'api' },
      { name: 'jobs', type: 'worker', framework: 'lambda' },
      { name: 'cron', type: 'worker', framework: 'vps' },
    ])
    const api = await read(join(target, 'apps/api/.env'))

    expect(existsSync(join(target, 'apps/cron/Dockerfile'))).toBe(true)
    expect(existsSync(join(target, 'apps/cron/src/schedule.ts'))).toBe(true)
    expect(existsSync(join(target, 'apps/jobs/template.yaml'))).toBe(true)
    expect(TOKEN.exec(await read(join(target, 'apps/cron/.env')))?.[1]).toBe(TOKEN.exec(api)?.[1])
    expect(existsSync(join(target, '.lore/libs/aws-sam/worker/deploying.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/libs/croner/worker/deploying.md'))).toBe(true)
    expect(JSON.parse(await read(join(target, 'package.json'))).scripts.cron).toBe(
      'pnpm --filter cron invoke',
    )
  })

  it('refuses a workspace without an api', async () => {
    const target = await workspace([{ name: 'web', type: 'web', framework: 'vite' }])

    await expect(
      addApp({ templates, knowledge, cwd: target, type: 'worker', install: false }),
    ).rejects.toMatchObject({ code: 'invalid_input' })
  })
})

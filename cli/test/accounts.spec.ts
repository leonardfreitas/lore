import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Accounts, Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'
import { type Flags, resolveAnswers } from '../../engine/src/questions.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

const flags = (overrides: Partial<Flags>): Flags => ({
  name: 'acme',
  types: 'api',
  apps: undefined,
  alone: true,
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
  noSocial: false,
  ...overrides,
})

describe('--accounts', () => {
  it('keeps what every project did without it, and signs in by password alone with staff', async () => {
    const self = await resolveAnswers(flags({ signIn: 'email-code', noSocial: true }), undefined)
    const staff = await resolveAnswers(flags({ accounts: 'staff' }), undefined)

    expect(self.accounts).toBe('self')
    expect(staff).toMatchObject({ accounts: 'staff', signIn: ['password'], social: [] })
  })

  it('refuses a way in that opens accounts by itself, an unknown answer, and a project without an api', async () => {
    await expect(
      resolveAnswers(flags({ accounts: 'staff', signIn: 'password,email-code' }), undefined),
    ).rejects.toThrow('signs in by password alone')
    await expect(
      resolveAnswers(flags({ accounts: 'staff', social: 'google' }), undefined),
    ).rejects.toThrow('has no social sign-in')
    await expect(resolveAnswers(flags({ accounts: 'admins' }), undefined)).rejects.toThrow(
      '--accounts takes self or staff',
    )
    await expect(
      resolveAnswers(flags({ accounts: 'staff', types: 'web', signIn: undefined }), undefined),
    ).rejects.toThrow('--accounts needs api')
  })
})

describe('a project whose staff open the accounts', () => {
  let root = ''

  afterEach(async () => {
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  async function project(accounts: Accounts) {
    root = await mkdtemp(join(tmpdir(), 'lore-accounts-'))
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
      accounts,
    }

    await generate({ templates, knowledge, target, install: false, answers })

    return target
  }

  it('has no sign-up and no self-deletion, manages the accounts, makes its first admin by command, and says so in .lore/', async () => {
    const target = await project('staff')
    const pkg = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'))
    const controller = await readFile(
      join(target, 'src/infra/http/controllers/password.controller.ts'),
      'utf8',
    )

    expect(existsSync(join(target, 'src/domain/auth/use-cases/sign-up.use-case.ts'))).toBe(false)
    expect(existsSync(join(target, 'src/domain/auth/use-cases/delete-account.use-case.ts'))).toBe(
      false,
    )
    expect(controller).not.toContain('/sign-up')
    expect(existsSync(join(target, 'src/infra/http/controllers/staff.controller.ts'))).toBe(true)
    expect(existsSync(join(target, 'migrations/Migration20261005111551_add_user_staff.ts'))).toBe(
      true,
    )
    expect(pkg.scripts['user:create-admin']).toContain('src/infra/cli/create-admin.ts')
    expect(existsSync(join(target, '.lore/features/staff/api/accounts.md'))).toBe(true)
    expect(JSON.parse(await readFile(join(target, '.lore/config.json'), 'utf8')).accounts).toBe(
      'staff',
    )
  })

  it('is none of that where each person opens their own', async () => {
    const target = await project('self')
    const pkg = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'))

    expect(existsSync(join(target, 'src/domain/auth/use-cases/sign-up.use-case.ts'))).toBe(true)
    expect(existsSync(join(target, 'src/infra/http/controllers/staff.controller.ts'))).toBe(false)
    expect(existsSync(join(target, 'src/infra/cli'))).toBe(false)
    expect(existsSync(join(target, 'migrations/Migration20261005111551_add_user_staff.ts'))).toBe(
      false,
    )
    expect(pkg.scripts['user:create-admin']).toBeUndefined()
    expect(existsSync(join(target, '.lore/staff'))).toBe(false)
  })
})

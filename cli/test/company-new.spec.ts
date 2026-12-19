import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { addApp } from '../../engine/src/add.ts'
import { checkCompany, checkProject } from '../../engine/src/check.ts'
import { companyAt, initCompany } from '../../engine/src/company.ts'
import type { Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'
import { applyPreset, parseNewArgs } from '../../engine/src/questions.ts'
import { syncCompany, syncProject } from '../../engine/src/sync.ts'
import { cliVersion } from '../../engine/src/version.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const cli = resolve(import.meta.dirname, '../src/cli.ts')

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args], {
    cwd,
    encoding: 'utf8',
  })
}

async function write(path: string, text: string): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, text)
}

// What a company's people commit: written into its working copy, then pushed where projects fetch it.
async function commit(
  work: string,
  remote: string,
  files: Record<string, string>,
): Promise<string> {
  for (const [path, text] of Object.entries(files)) {
    await write(join(work, path), text)
  }
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Decide'], work)
  git(['push', '--quiet', remote, 'HEAD:main'], work)

  return git(['rev-parse', 'HEAD'], work).trim()
}

async function publishedCompany(root: string): Promise<{ work: string; remote: string }> {
  const work = join(root, 'work')
  const remote = join(root, 'remote.git')

  await initCompany({ knowledge, target: work, name: 'Acme' })
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Start'], work)
  git(['clone', '--quiet', '--bare', work, remote], root)

  return { work, remote }
}

const API: Answers = {
  name: 'billing',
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

describe("a project of a company's", () => {
  let root = ''
  const before = process.env.LORE_COMPANIES

  afterEach(async () => {
    if (before === undefined) delete process.env.LORE_COMPANIES
    else process.env.LORE_COMPANIES = before
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  it("receives the company's rules in their own place, each replacing Lore's file at its path", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-new-'))
    const lore = join(root, 'sources/lore')
    const company = join(root, 'sources/company')
    const target = join(root, 'billing')

    await cp(knowledge, lore, { recursive: true })
    await write(join(company, 'defaults/api/pagination.md'), '# Pagination at Acme\n')
    await write(join(company, 'features/auth/api/auth.md'), '# Sign-in at Acme\n')
    await write(join(company, 'defaults/api/billing.md'), '# Billing\n')
    await write(join(company, 'libs/zod/api/billing.md'), '# Billing in Zod\n')
    await write(join(company, 'libs/prisma/api/billing.md'), '# Billing in Prisma\n')
    await write(join(company, 'libs/zod/api/nothing.md'), '# A rule nobody wrote\n')

    await generate({
      templates,
      knowledge: { lore, company },
      target,
      install: false,
      answers: {
        ...API,
        company: { repository: 'git@example.com:acme/rules.git', revision: 'abc' },
      },
    })

    const has = (path: string) => existsSync(join(target, '.lore', path))
    const index = await readFile(join(target, '.lore/INDEX.md'), 'utf8')

    // Replaced, file by file: the API's sign-in is the company's, the client's session stays Lore's.
    expect(has('company/defaults/api/pagination.md')).toBe(true)
    expect(has('defaults/api/pagination.md')).toBe(false)
    expect(has('libs/zod/api/pagination.md')).toBe(true)
    expect(has('company/features/auth/api/auth.md')).toBe(true)
    expect(has('features/auth/api/auth.md')).toBe(false)
    expect(has('features/auth/client/data.md')).toBe(true)
    // Added: a rule of the company's, and its library's file, but no library the project does not use, and no file
    // that fulfils no rule.
    expect(has('company/defaults/api/billing.md')).toBe(true)
    expect(has('company/libs/zod/api/billing.md')).toBe(true)
    expect(has('company/libs/prisma')).toBe(false)
    expect(has('company/libs/zod/api/nothing.md')).toBe(false)
    expect(index).toContain(
      '[company/defaults/api/billing.md](company/defaults/api/billing.md): Billing',
    )
    expect(index).not.toContain('[defaults/api/pagination.md]')
    expect(JSON.parse(await readFile(join(target, '.lore/config.json'), 'utf8')).company).toEqual({
      repository: 'git@example.com:acme/rules.git',
      revision: 'abc',
    })
  })

  it('takes the answers of a preset, and a flag given beside it wins', () => {
    const { flags } = parseNewArgs(['billing', '--no-mcp', '--languages', 'pt-BR'])
    const merged = applyPreset(
      flags,
      {
        apps: [
          { name: 'api', type: 'api' },
          { name: 'site', type: 'web', framework: 'next' },
        ],
        architecture: 'monorepo',
        mcp: true,
        multiLanguage: false,
        languages: ['en'],
        signIn: ['password', 'email-code'],
        social: [],
      },
      'saas',
    )

    expect(merged).toMatchObject({
      types: 'api',
      apps: ['site=web:next'],
      monorepo: true,
      alone: false,
      mcp: false,
      noMcp: true,
      singleLanguage: true,
      languages: 'pt-BR',
      signIn: 'password,email-code',
      noSocial: true,
    })
    // What the preset leaves out is asked as if there were none.
    expect(merged.multiTenant || merged.singleTenant).toBe(false)
    expect(() => applyPreset(flags, { database: 'mysql' }, 'saas')).toThrow('database')
    expect(() => applyPreset(flags, { mcp: 'yes' }, 'saas')).toThrow('mcp must be true or false')
  })

  it('is generated by lore new from the company named or the default one, and from neither with --no-company', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-new-'))
    const { work, remote } = await publishedCompany(root)
    const env = { ...process.env, LORE_COMPANIES: join(root, 'home') }
    const lore = (args: string[]) => {
      const result = spawnSync(
        process.execPath,
        [cli, ...args, ...(args[0] === 'new' ? ['--skip-install'] : []), '--json'],
        {
          cwd: root,
          env,
          encoding: 'utf8',
        },
      )
      return JSON.parse(result.stdout)
    }
    const revision = await commit(work, remote, {
      '.lore/presets/service.json': JSON.stringify({ types: ['api'], architecture: 'alone' }),
      '.lore/company/defaults/api/pagination.md': '# Pagination at Acme\n',
    })
    const conventions = [
      '--single-tenant',
      '--single-language',
      '--languages',
      'en',
      '--no-email',
      '--sign-in',
      'password',
    ]

    const named = lore([
      'new',
      'billing',
      '--company',
      remote,
      '--preset',
      'service',
      ...conventions,
    ])

    expect(named).toMatchObject({
      ok: true,
      data: { types: ['api'], architecture: 'alone', company: { repository: remote, revision } },
    })
    expect(existsSync(join(root, 'billing/.lore/company/defaults/api/pagination.md'))).toBe(true)
    expect(existsSync(join(root, 'billing/.lore/defaults/api/pagination.md'))).toBe(false)

    expect(lore(['company', 'use', remote])).toMatchObject({ ok: true })
    const defaulted = lore([
      'new',
      'orders',
      '--types',
      'api',
      '--alone',
      ...conventions,
      '--sign-in',
      'password',
    ])
    expect(defaulted).toMatchObject({ ok: true, data: { company: { repository: remote } } })

    const alone = lore([
      'new',
      'notes',
      '--types',
      'api',
      '--alone',
      '--no-company',
      ...conventions,
      '--sign-in',
      'password',
    ])
    expect(alone.ok).toBe(true)
    expect(alone.data.company).toBeUndefined()
    expect(existsSync(join(root, 'notes/.lore/defaults/api/pagination.md'))).toBe(true)

    expect(lore(['new', 'x', '--no-company', '--preset', 'service'])).toMatchObject({
      ok: false,
      error: { code: 'invalid_input' },
    })
    expect(
      lore(['new', 'x', '--company', remote, '--preset', 'missing', ...conventions]),
    ).toMatchObject({
      ok: false,
      error: { code: 'invalid_input', message: expect.stringContaining('Its presets: service') },
    })
  })

  it("is refused when the company holds another version of Lore's rules", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-new-'))
    const { work, remote } = await publishedCompany(root)

    await commit(work, remote, {
      '.lore/config.json': `${JSON.stringify({ lore: '0.0.1', company: 'Acme' })}\n`,
    })

    const result = spawnSync(
      process.execPath,
      [cli, 'new', 'billing', '--company', remote, '--types', 'api', '--alone', '--json'],
      { cwd: root, env: { ...process.env, LORE_COMPANIES: join(root, 'home') }, encoding: 'utf8' },
    )

    expect(JSON.parse(result.stdout)).toMatchObject({
      ok: false,
      error: { code: 'version_mismatch', message: expect.stringContaining('Lore 0.0.1') },
    })
    expect(existsSync(join(root, 'billing'))).toBe(false)
  })

  it('grows from the commit of the company it follows, never from a later one', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-new-'))
    process.env.LORE_COMPANIES = join(root, 'home')
    const { work, remote } = await publishedCompany(root)
    const target = join(root, 'billing')
    const followed = await companyAt({ address: remote })

    await generate({
      templates,
      knowledge: followed,
      target,
      install: false,
      answers: {
        ...API,
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        company: { repository: remote, revision: followed.revision },
      },
    })
    await followed.release()

    // Decided after the project was made: it reaches the project by lore sync, not by lore add.
    await commit(work, remote, { '.lore/company/defaults/client/forms.md': '# Forms at Acme\n' })

    await addApp({ templates, knowledge, cwd: target, type: 'web', install: false })

    expect(existsSync(join(target, '.lore/base/client/data.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/defaults/client/forms.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/company/defaults/client'))).toBe(false)
  })

  it('is generated from the clone Lore has when the company cannot be fetched, saying which commit', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-new-'))
    const { remote } = await publishedCompany(root)
    const home = join(root, 'home')
    const first = await companyAt({ address: remote, home })

    await rm(remote, { recursive: true, force: true })
    const offline = await companyAt({ address: remote, home })

    expect(first.warning).toBeUndefined()
    expect(offline.revision).toBe(first.revision)
    expect(offline.warning).toContain(`at ${first.revision.slice(0, 7)}`)
  })
})

describe('lore sync with a company', () => {
  let root = ''
  const before = process.env.LORE_COMPANIES

  beforeAll(() => {
    // A sync commits as the person running it, whom a test machine's Git may not know.
    Object.assign(process.env, {
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@t',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@t',
    })
  })

  afterEach(async () => {
    if (before === undefined) delete process.env.LORE_COMPANIES
    else process.env.LORE_COMPANIES = before
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  // A project of the company's, committed, as its team would have it.
  async function project(remote: string, home: string): Promise<string> {
    const target = join(root, 'billing')
    const followed = await companyAt({ address: remote, home })

    await generate({
      templates,
      knowledge: followed,
      target,
      install: false,
      answers: {
        ...API,
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        company: { repository: remote, revision: followed.revision },
      },
    })
    await followed.release()
    git(['add', '-A'], target)
    git(['commit', '--quiet', '-m', 'Start'], target)

    return target
  }

  it("moves a project to its company's latest rules, quoting the decisions merged since, on a branch", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-sync-'))
    const home = join(root, 'home')
    const { work, remote } = await publishedCompany(root)
    const target = await project(remote, home)
    const started = git(['rev-parse', 'HEAD'], work).trim()

    const latest = await commit(work, remote, {
      '.lore/company/defaults/api/pagination.md': '# Pagination at Acme\n\nBy cursor, always.\n',
      '.lore/decisions/2026-12-17-pagination.md':
        '# Pagination by cursor\n\nOffsets skip rows under concurrent writes.\n',
    })

    const synced = await syncProject({ templates, knowledge, notes: '', cwd: target, home })

    expect(synced).toMatchObject({
      from: cliVersion(),
      to: cliVersion(),
      company: { name: 'Acme', repository: remote, from: started, to: latest },
      upToDate: false,
      branch: `lore/sync-${latest.slice(0, 7)}`,
      code: [],
      teamEdits: [],
      decisions: ['2026-12-17-pagination.md'],
    })
    expect(synced.context).toEqual(
      expect.arrayContaining([
        'A\t.lore/company/defaults/api/pagination.md',
        'D\t.lore/defaults/api/pagination.md',
      ]),
    )
    expect(
      await readFile(join(target, '.lore/company/defaults/api/pagination.md'), 'utf8'),
    ).toContain('By cursor')
    expect(JSON.parse(await readFile(join(target, '.lore/config.json'), 'utf8')).company).toEqual({
      repository: remote,
      revision: latest,
    })

    const report = await readFile(join(target, '.lore/sync/SYNC.md'), 'utf8')
    expect(report).toContain('### 2026-12-17-pagination.md')
    expect(report).toContain('Offsets skip rows under concurrent writes.')
    expect(synced.prompt).toContain("Bring the code in line with the company's rules that changed")
    expect(synced.prompt).not.toContain('code.patch')
    expect(git(['branch', '--show-current'], target).trim()).toBe(synced.branch)
    expect(git(['status', '--porcelain'], target)).toBe('')
    expect((await checkProject({ root: target, home })).findings.map(({ code }) => code)).toEqual([
      'not_listed',
    ])

    // Once synced, it is up to date.
    expect(
      (await syncProject({ templates, knowledge, notes: '', cwd: target, home })).upToDate,
    ).toBe(true)
  })

  it('is checked against its company: behind it, or missing from its list, which only warn', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-check-'))
    const home = join(root, 'home')
    const { work, remote } = await publishedCompany(root)
    const target = await project(remote, home)

    git(['remote', 'add', 'origin', 'git@github.com:acme/billing.git'], target)

    const first = await checkProject({ root: target, home })
    expect(first.passed).toBe(true)
    expect(first.findings.map(({ code }) => code)).toEqual(['not_listed'])
    expect(first.findings[0]?.message).toContain('.lore/projects/billing.json')
    expect(first.company).toMatchObject({ name: 'Acme', behind: 0 })

    // Listed by its HTTPS address, in another case: the same repository.
    const latest = await commit(work, remote, {
      '.lore/decisions/2026-12-17-pagination.md': '# Pagination by cursor\n',
      '.lore/projects/billing.json': '{ "repository": "https://github.com/Acme/billing" }\n',
    })

    const behind = await checkProject({ root: target, home })
    expect(behind.passed).toBe(true)
    expect(behind.findings.map(({ level, code }) => [level, code])).toEqual([
      ['warning', 'behind_company'],
    ])
    expect(behind.company).toMatchObject({ behind: 1, latest })

    // Unreachable, the clone Lore has is compared with, and said so.
    await rm(remote, { recursive: true, force: true })
    const offline = await checkProject({ root: target, home })
    expect(offline.company?.warning).toContain('Could not fetch')
    expect(offline.findings.map(({ code }) => code)).toEqual(['behind_company'])
  })

  it('refuses a company it cannot fetch, or one on another version of Lore', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-sync-'))
    const home = join(root, 'home')
    const { work, remote } = await publishedCompany(root)
    const target = await project(remote, home)
    const config = join(work, '.lore/config.json')

    await commit(work, remote, {
      '.lore/config.json': JSON.stringify({
        ...JSON.parse(await readFile(config, 'utf8')),
        lore: '99.0.0',
      }),
    })

    await expect(
      syncProject({ templates, knowledge, notes: '', cwd: target, home }),
    ).rejects.toMatchObject({ code: 'version_mismatch' })

    await rm(remote, { recursive: true, force: true })

    await expect(
      syncProject({ templates, knowledge, notes: '', cwd: target, home }),
    ).rejects.toMatchObject({ code: 'company_unavailable' })
    expect(existsSync(join(target, '.lore/sync'))).toBe(false)
  })

  it("brings a company's copy of Lore's rules to this version, naming the company's rules to review", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-sync-'))
    const { work } = await publishedCompany(root)
    const config = join(work, '.lore/config.json')

    // As an older Lore left it: another pagination rule, which the company replaced, and a version before this one.
    await writeFile(
      config,
      JSON.stringify({ ...JSON.parse(await readFile(config, 'utf8')), lore: '1.0.0' }),
    )
    await write(join(work, '.lore/lore/defaults/api/pagination.md'), '# Pagination, as it was\n')
    await write(join(work, '.lore/company/defaults/api/pagination.md'), '# Pagination at Acme\n')
    await write(join(work, '.lore/company/defaults/api/naming.md'), '# Our own rule\n')
    git(['add', '-A'], work)
    git(['commit', '--quiet', '-m', 'Before'], work)

    // Lore's copy edited by hand fails the check; the company's own rules are the company's.
    expect(checkCompany(work).findings.map(({ level, code, path }) => [level, code, path])).toEqual(
      [['error', 'edited', '.lore/lore/defaults/api/pagination.md']],
    )

    const synced = await syncCompany({ templates, knowledge, notes: '', cwd: work })

    expect(synced).toMatchObject({
      from: '1.0.0',
      to: cliVersion(),
      company: 'Acme',
      upToDate: false,
      branch: `lore/sync-${cliVersion()}`,
      changed: ['M\t.lore/lore/defaults/api/pagination.md'],
      review: ['.lore/company/defaults/api/pagination.md'],
    })
    expect(JSON.parse(await readFile(config, 'utf8')).lore).toBe(cliVersion())
    expect(await readFile(join(work, '.lore/sync/SYNC.md'), 'utf8')).toContain(
      '- `.lore/company/defaults/api/pagination.md`',
    )
    expect(synced.prompt).toContain('.lore/decisions/')
    expect(git(['log', '-1', '--format=%s'], work).trim()).toBe(
      `Bring Lore's rules from 1.0.0 to ${cliVersion()}`,
    )
    expect(git(['status', '--porcelain'], work)).toBe('')
    expect(checkCompany(work)).toMatchObject({ scope: 'company', passed: true, findings: [] })

    // Once synced, it is up to date.
    expect((await syncCompany({ templates, knowledge, notes: '', cwd: work })).upToDate).toBe(true)
  })
})

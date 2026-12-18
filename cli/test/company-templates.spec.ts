import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { addApp } from '../../engine/src/add.ts'
import { checkCompany, checkText } from '../../engine/src/check.ts'
import { initCompany } from '../../engine/src/company.ts'
import { copyTemplate } from '../../engine/src/compose.ts'
import type { Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'

// A company's templates (plan.md, step 5): files `lore new` and `lore add` lay on Lore's, before the features are cut.

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const cli = resolve(import.meta.dirname, '../src/cli.ts')

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args], {
    cwd,
    encoding: 'utf8',
  })
}

async function write(path: string, text: string | Buffer): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, text)
}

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

const ANSWERS: Answers = {
  name: 'billing',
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

// A file of the company's that marks what only a project with staff accounts holds.
const STAFF_MARKED = `export const owner = 'acme'
// lore:staff
export const staff = true
// lore:end-staff
`

let root = ''

afterEach(async () => {
  if (root !== '') await rm(root, { recursive: true, force: true })
  root = ''
})

describe("a company's templates", () => {
  it("replace a file of Lore's, add one, and are cut like Lore's", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-templates-'))
    const company = join(root, 'templates')
    const target = join(root, 'billing')

    await write(join(company, 'api/Dockerfile'), 'FROM node:24\n')
    await write(join(company, 'api/.swcrc'), '{ "acme": true }\n')
    await write(join(company, 'api/src/acme.ts'), STAFF_MARKED)
    // Another template's files never reach an API alone, nor the workspace's.
    await write(join(company, 'web-vite/src/acme.ts'), 'export {}\n')
    await write(join(company, 'workspace/ACME.md'), '# Acme\n')

    await generate({
      templates: { lore: templates, company },
      knowledge,
      target,
      install: false,
      answers: ANSWERS,
    })

    expect(await readFile(join(target, 'Dockerfile'), 'utf8')).toBe('FROM node:24\n')
    expect(await readFile(join(target, '.swcrc'), 'utf8')).toBe('{ "acme": true }\n')
    expect(await readFile(join(target, 'src/acme.ts'), 'utf8')).toBe(
      "export const owner = 'acme'\n",
    )
    expect(existsSync(join(target, 'ACME.md'))).toBe(false)
    // Lore's own files arrive as ever.
    expect(existsSync(join(target, 'src/domain/users'))).toBe(true)
  })

  it("reach a workspace's root and each app of their template", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-templates-'))
    const company = join(root, 'templates')
    const target = join(root, 'billing')

    await write(join(company, 'workspace/.github/workflows/deploy.yml'), 'name: Deploy\n')
    await write(join(company, 'api/Dockerfile'), 'FROM node:24\n')
    await write(join(company, 'web-vite/src/acme.ts'), STAFF_MARKED)
    await write(join(company, 'web-next/src/acme.ts'), 'export {}\n')

    await generate({
      templates: { lore: templates, company },
      knowledge,
      target,
      install: false,
      answers: {
        ...ANSWERS,
        types: ['api', 'web'],
        apps: [
          { name: 'api', type: 'api' },
          { name: 'web', type: 'web', framework: 'vite' },
          { name: 'site', type: 'web', framework: 'vite' },
        ],
        architecture: 'monorepo',
        accounts: 'staff',
      },
    })

    expect(await readFile(join(target, '.github/workflows/deploy.yml'), 'utf8')).toBe(
      'name: Deploy\n',
    )
    expect(existsSync(join(target, 'apps/api/Dockerfile'))).toBe(true)
    // With staff accounts, the marked block stays and only its markers go.
    for (const web of ['web', 'site']) {
      expect(await readFile(join(target, `apps/${web}/src/acme.ts`), 'utf8')).toBe(
        "export const owner = 'acme'\nexport const staff = true\n",
      )
    }
  })

  it("leave a company's .gitignore in place of a published template's", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-templates-'))

    // Inside npm's tarball Lore's .gitignore ships undotted, and is restored before the company's arrive.
    await write(join(root, 'lore/api/gitignore'), 'node_modules\n')
    await write(join(root, 'company/api/.gitignore'), 'node_modules\n.acme\n')

    await copyTemplate(
      { lore: join(root, 'lore'), company: join(root, 'company') },
      'api',
      join(root, 'out'),
    )

    expect(await readFile(join(root, 'out/.gitignore'), 'utf8')).toBe('node_modules\n.acme\n')
    expect(existsSync(join(root, 'out/gitignore'))).toBe(false)
  })

  it('are laid by lore new from the company, and by lore add at the commit the project follows', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-templates-'))
    const { work, remote } = await publishedCompany(root)
    const home = join(root, 'home')

    await commit(work, remote, {
      '.lore/templates/api/Dockerfile': 'FROM node:24\n',
      '.lore/templates/web-vite/src/acme.ts': 'export const version = 1\n',
    })

    const created = spawnSync(
      process.execPath,
      [
        cli,
        'new',
        'billing',
        '--company',
        remote,
        '--types',
        'api',
        '--monorepo',
        '--single-tenant',
        '--single-language',
        '--languages',
        'en',
        '--no-email',
        '--sign-in',
        'password',
        '--skip-install',
        '--json',
      ],
      { cwd: root, env: { ...process.env, LORE_COMPANIES: home }, encoding: 'utf8' },
    )

    expect(JSON.parse(created.stdout)).toMatchObject({ ok: true })
    expect(await readFile(join(root, 'billing/apps/api/Dockerfile'), 'utf8')).toBe('FROM node:24\n')

    // Changed after the project was made: it reaches the project by lore sync, not by lore add.
    await commit(work, remote, {
      '.lore/templates/web-vite/src/acme.ts': 'export const version = 2\n',
    })

    const before = process.env.LORE_COMPANIES
    process.env.LORE_COMPANIES = home

    try {
      await addApp({
        templates,
        knowledge,
        cwd: join(root, 'billing'),
        type: 'web',
        install: false,
      })
    } finally {
      if (before === undefined) delete process.env.LORE_COMPANIES
      else process.env.LORE_COMPANIES = before
    }

    expect(await readFile(join(root, 'billing/apps/web/src/acme.ts'), 'utf8')).toBe(
      'export const version = 1\n',
    )
  })
})

describe("lore check on a company's templates", () => {
  it('names a folder Lore has no template for, a marker of nothing, and a block left open', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-templates-'))
    const work = join(root, 'work')

    await initCompany({ knowledge, target: work, name: 'Acme' })
    expect(checkCompany(work)).toMatchObject({ passed: true, findings: [] })

    const at = (path: string) => join(work, '.lore/templates', path)

    await write(at('api/src/acme.ts'), STAFF_MARKED)
    await write(at('api/README.md'), '<!-- lore:sms -->\nTexts.\n<!-- lore:end-sms -->\n')
    await write(at('api/logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x2f, 0x2f]))
    expect(checkCompany(work)).toMatchObject({ passed: true, findings: [] })

    await write(at('web-remix/src/acme.ts'), 'export {}\n')
    await write(at('api/src/typo.ts'), 'const a = 1 // lore:stafff\n')
    await write(at('api/src/open.ts'), '// lore:staff\nexport {}\n')

    const checked = checkCompany(work)

    expect(checked.passed).toBe(false)
    expect(checked.findings.map(({ level, code, path }) => [level, code, path])).toEqual([
      ['error', 'open_marker', '.lore/templates/api/src/open.ts'],
      ['error', 'unknown_marker', '.lore/templates/api/src/typo.ts'],
      ['error', 'unknown_template', '.lore/templates/web-remix'],
    ])
    expect(checkText(checked)).toContain("Not laid on Lore's templates:")
    expect(checkText(checked)).not.toContain('Edited by hand')
  })
})

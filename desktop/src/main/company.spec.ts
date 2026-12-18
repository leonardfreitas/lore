// A company's rules through the Desktop, against a real Git repository: what "new project" offers from it, a project
// made from it, and what `lore check` says of that project in the list and on its own.
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { initCompany, useCompany } from '../../../engine/src/company.ts'
import type { NewProject } from '../shared/ipc.ts'
import { checkAll, checkOne } from './check.ts'
import { companyForNew, createProject } from './create.ts'
import { Projects } from './projects.ts'

const knowledge = resolve(import.meta.dirname, '../../../.lore-templates')

let root = ''
let home = ''
let projects: Projects

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args], {
    cwd,
    encoding: 'utf8',
  })
}

// What a company's people commit: written into its working copy, then pushed where projects fetch it.
function commit(work: string, remote: string, files: Record<string, string>): string {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(work, path)), { recursive: true })
    writeFileSync(join(work, path), text)
  }
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Decide'], work)
  git(['push', '--quiet', remote, 'HEAD:main'], work)

  return git(['rev-parse', 'HEAD'], work).trim()
}

async function publishedCompany(): Promise<{ work: string; remote: string }> {
  const work = join(root, 'work')
  const remote = join(root, 'remote.git')

  await initCompany({ knowledge, target: work, name: 'Acme' })
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Start'], work)
  git(['clone', '--quiet', '--bare', work, remote], root)

  return { work, remote }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'lore-desktop-company-'))
  home = join(root, 'companies')
  projects = new Projects(join(root, 'projects.json'))
})

test('without a default company, "new project" offers none', async () => {
  expect(await companyForNew(home)).toEqual({ state: 'none' })
})

test('the default company comes with its presets, and one lore new would refuse is told, not offered', async () => {
  const { work, remote } = await publishedCompany()
  const revision = commit(work, remote, {
    '.lore/presets/backend.json': JSON.stringify({
      types: ['api'],
      mcp: true,
      languages: ['pt-BR'],
    }),
    '.lore/presets/broken.json': JSON.stringify({ colour: 'blue' }),
  })
  await useCompany({ address: remote, home })

  const company = await companyForNew(home)

  expect(company).toMatchObject({ state: 'ready', name: 'Acme', address: remote, revision })
  if (company.state !== 'ready') return
  expect(company.presets).toEqual([
    { name: 'backend', values: { types: ['api'], mcp: true, languages: ['pt-BR'] } },
  ])
  expect(company.warnings).toEqual([expect.stringContaining('The preset "broken" holds colour')])
})

test("a company on another Lore's rules is refused with the CLI's error", async () => {
  const { work, remote } = await publishedCompany()
  const config = JSON.parse(readFileSync(join(work, '.lore/config.json'), 'utf8'))
  commit(work, remote, {
    '.lore/config.json': `${JSON.stringify({ ...config, lore: '0.0.1' }, null, 2)}\n`,
  })
  await useCompany({ address: remote, home })

  expect(await companyForNew(home)).toMatchObject({
    state: 'failed',
    code: 'version_mismatch',
    message: expect.stringContaining("Acme's rules hold Lore 0.0.1's"),
  })
})

test('a project made from the company follows it, and the check tells what changed since', async () => {
  const { work, remote } = await publishedCompany()
  const revision = commit(work, remote, {
    '.lore/company/defaults/core/naming.md':
      '# Naming\n\nAcme names every table in the singular.\n',
  })
  await useCompany({ address: remote, home })

  const input: NewProject = {
    parent: root,
    name: 'billing',
    apps: [{ name: 'web', type: 'web' }],
    architecture: 'alone',
    multiTenant: false,
    multiLanguage: false,
    languages: ['en'],
    mcp: false,
    signIn: ['password'],
    email: false,
    social: [],
    company: { address: remote, revision },
  }
  const created = await createProject(input, projects, { onLog: () => {}, home })

  expect(created.ok).toBe(true)
  if (!created.ok) return
  const path = created.project.path

  expect(created.project.config?.company).toEqual({ repository: remote, revision })
  expect(readFileSync(join(path, '.lore/company/defaults/core/naming.md'), 'utf8')).toContain(
    'singular',
  )
  expect(created.warnings.at(-1)).toContain('add .lore/projects/billing.json to Acme')

  // Fresh, it only lacks a listing: it has no Git address yet.
  const fresh = await checkOne(path, home)
  expect(fresh).toMatchObject({ ok: true, checked: { passed: true, company: { behind: 0 } } })
  if (!fresh.ok) return
  expect(fresh.checked.findings.map((finding) => finding.code)).toEqual(['not_listed'])

  // The company moves on, and a file of Lore's is edited by hand: the list fetches once and sees both.
  commit(work, remote, {
    '.lore/company/defaults/core/routes.md': '# Routes\n\nAcme versions every route.\n',
  })
  appendFileSync(join(path, '.lore/INDEX.md'), '\nA line nobody should add.\n')

  const all = await checkAll(projects, home)

  expect(Object.keys(all)).toEqual([path])
  expect(all[path]).toMatchObject({ ok: true, checked: { passed: false, company: { behind: 1 } } })
  const codes = all[path]?.ok === true ? all[path].checked.findings.map((one) => one.code) : []
  expect(codes).toEqual(expect.arrayContaining(['edited', 'behind_company', 'not_listed']))
}, 300_000)

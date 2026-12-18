// The company's screen against a real Git repository: what it reads from Lore's clone, which project of its list is
// on this machine, which folder may be the working copy, and a decision proposed there.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { initCompany, useCompany } from '../../../engine/src/company.ts'
import { companyOverview, copyProblem, propose } from './company.ts'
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

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

// A company with a rule replacing Lore's and one of its own, a decision, a preset and two projects listed.
async function publishedCompany(): Promise<{ work: string; remote: string }> {
  const work = join(root, 'work')
  const remote = join(root, 'remote.git')

  await initCompany({ knowledge, target: work, name: 'Acme' })
  write(join(work, '.lore/company/defaults/api/pagination.md'), '# Pagination at Acme\n')
  write(join(work, '.lore/company/defaults/api/billing.md'), '# Billing\n')
  write(join(work, '.lore/decisions/2026-12-01-cursor.md'), '# Pagination by cursor\n')
  write(join(work, '.lore/decisions/2026-12-10-billing.md'), '# Billing in cents\n')
  write(join(work, '.lore/presets/backend.json'), JSON.stringify({ types: ['api'], mcp: true }))
  write(
    join(work, '.lore/projects/billing.json'),
    JSON.stringify({ repository: 'https://github.com/acme/billing.git' }),
  )
  write(
    join(work, '.lore/projects/portal.json'),
    JSON.stringify({ repository: 'git@github.com:acme/portal.git' }),
  )
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Start'], work)
  git(['clone', '--quiet', '--bare', work, remote], root)

  return { work, remote }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'lore-desktop-company-screen-'))
  home = join(root, 'companies')
  projects = new Projects(join(root, 'projects.json'))
})

test('without a default company, the screen has none to show', async () => {
  expect(await companyOverview(projects, {}, home)).toEqual({ state: 'none' })
})

test("reads the company's rules, decisions, projects and presets, and finds a listed project on this machine", async () => {
  const { remote } = await publishedCompany()
  await useCompany({ address: remote, home })

  // A project of the list, cloned over SSH where the company lists it over HTTPS.
  const billing = join(root, 'billing')
  write(
    join(billing, '.lore/config.json'),
    JSON.stringify({ types: ['web'], architecture: 'alone', multiTenant: false }),
  )
  git(['init', '--quiet'], billing)
  git(['remote', 'add', 'origin', 'git@github.com:Acme/billing.git'], billing)
  projects.add(billing)

  const overview = await companyOverview(projects, {}, home)

  expect(overview).toMatchObject({ state: 'ready', name: 'Acme', address: remote, warnings: [] })
  if (overview.state !== 'ready') return
  expect(overview.rules).toEqual([
    { path: 'defaults/api/billing.md', title: 'Billing', replaces: false },
    { path: 'defaults/api/pagination.md', title: 'Pagination at Acme', replaces: true },
  ])
  expect(overview.decisions).toEqual([
    { file: '2026-12-10-billing.md', title: 'Billing in cents', date: '2026-12-10' },
    { file: '2026-12-01-cursor.md', title: 'Pagination by cursor', date: '2026-12-01' },
  ])
  expect(overview.projects).toEqual([
    { name: 'billing', repository: 'https://github.com/acme/billing.git', path: billing },
    { name: 'portal', repository: 'git@github.com:acme/portal.git' },
  ])
  expect(overview.presets).toEqual([{ name: 'backend', values: { types: ['api'], mcp: true } }])
  expect(readFileSync(join(overview.root, '.lore/company/defaults/api/billing.md'), 'utf8')).toBe(
    '# Billing\n',
  )
  expect(overview.copy).toBeUndefined()
})

test('the working copy is a clone of the company, and a decision proposed there is a branch of its own', async () => {
  const { work, remote } = await publishedCompany()
  await useCompany({ address: remote, home })

  const copy = join(root, 'copy')
  git(['clone', '--quiet', remote, copy], root)
  git(['config', 'user.name', 'Ana Souza'], copy)
  git(['config', 'user.email', 'ana@example.com'], copy)

  expect(await copyProblem(join(root, 'billing-nowhere'), remote)).toContain(
    "is not a company's repository",
  )
  // The company's own folder has no origin: it is not a clone of the address.
  expect(await copyProblem(work, remote)).toContain(`is not a clone of ${remote}`)
  expect(await copyProblem(copy, remote)).toBeUndefined()

  const overview = await companyOverview(projects, { [remote]: copy }, home)
  expect(overview).toMatchObject({ state: 'ready', copy })

  const proposed = await propose(copy, {
    title: 'Billing in cents',
    decided: 'Amounts are integers of cents.',
    options: 'Decimals, or cents.',
    why: 'Floats round.',
    rules: ['defaults/api/billing.md'],
  })

  expect(proposed).toMatchObject({ ok: true, branch: expect.stringMatching(/^lore\/decision-/) })
  if (!proposed.ok) return
  expect(git(['branch', '--show-current'], copy).trim()).toBe(proposed.branch)
  expect(readFileSync(join(copy, proposed.file), 'utf8')).toContain('Proposed by Ana Souza')

  // The same title again is refused with the CLI's code, and nothing is written.
  git(['switch', '--quiet', 'main'], copy)
  expect(
    await propose(copy, {
      title: 'Billing in cents',
      decided: 'x',
      options: '',
      why: 'y',
      rules: [],
    }),
  ).toMatchObject({ ok: false, code: 'branch_exists' })
})

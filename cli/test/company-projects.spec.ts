import { execFileSync, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { companyProjectsText } from '../../engine/src/check.ts'
import { companyAt, initCompany } from '../../engine/src/company.ts'
import type { Answers } from '../../engine/src/context.ts'
import { generate } from '../../engine/src/generate.ts'

// `lore company projects` (plan.md, step 5, "Lore Desktop removed"): every project a company lists, cloned and checked.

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

async function commit(work: string, files: Record<string, string>): Promise<void> {
  for (const [path, text] of Object.entries(files)) {
    await write(join(work, path), text)
  }
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Change'], work)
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

let root = ''

afterEach(async () => {
  if (root !== '') await rm(root, { recursive: true, force: true })
  root = ''
})

describe('lore company projects', () => {
  it('checks every project the company lists, and sets apart the exceptions several make', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-projects-'))
    const home = join(root, 'home')
    const work = join(root, 'rules')
    const remote = join(root, 'rules.git')

    await initCompany({ knowledge, target: work, name: 'Acme' })
    await commit(work, {})
    git(['clone', '--quiet', '--bare', work, remote], root)
    git(['remote', 'add', 'origin', remote], work)

    // A project of the company's, with its own address, replacing Lore's pagination for a reason of its own.
    const project = async (name: string): Promise<string> => {
      const target = join(root, name)
      const address = join(root, `${name}.git`)
      const rules = await companyAt({ address: remote, home })

      await generate({
        templates,
        knowledge: rules,
        target,
        install: false,
        answers: { ...ANSWERS, name, company: { repository: remote, revision: rules.revision } },
      })
      await rules.release()
      await commit(target, {
        '.context/api.md':
          '# API\n\nReplaces .lore/defaults/api/pagination.md: our lists are short.\n',
      })
      git(['init', '--quiet', '--bare', '--initial-branch=main', address], root)
      git(['push', '--quiet', address, 'HEAD:main'], target)

      return address
    }

    const billing = await project('billing')

    // Decided after billing was made, before orders: billing is behind.
    await commit(work, { '.lore/company/defaults/api/naming.md': '# Naming at Acme\n' })
    git(['push', '--quiet', 'origin', 'HEAD:main'], work)

    const orders = await project('orders')

    await commit(work, {
      '.lore/projects/billing.json': JSON.stringify({ repository: billing }),
      '.lore/projects/orders.json': JSON.stringify({ repository: orders }),
      '.lore/projects/gone.json': JSON.stringify({ repository: join(root, 'gone.git') }),
    })

    const result = spawnSync(process.execPath, [cli, 'company', 'projects', '--json'], {
      cwd: work,
      env: { ...process.env, LORE_COMPANIES: home },
      encoding: 'utf8',
    })
    const body = JSON.parse(result.stdout)

    // One project could not be read, so the run says so in its exit code.
    expect(result.status).toBe(1)
    expect(body).toMatchObject({ ok: true, command: 'company' })
    expect(
      body.data.projects.map((one: { name: string; checked?: { company: { behind: number } } }) => [
        one.name,
        one.checked?.company.behind,
      ]),
    ).toEqual([
      ['billing', 1],
      ['gone', undefined],
      ['orders', 0],
    ])
    expect(body.data.projects[1].problem).toContain('could not be cloned')
    expect(body.data.repeated).toEqual([
      { replaces: '.lore/defaults/api/pagination.md', projects: ['billing', 'orders'] },
    ])

    const text = companyProjectsText(body.data)

    expect(text).toContain('billing  1 commit behind, 1 exception')
    expect(text).toContain('orders   1 exception')
    expect(text).toContain('.lore/defaults/api/pagination.md, in 2 projects: billing, orders')
  })

  it("is refused outside a company's repository", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-projects-'))

    const result = spawnSync(process.execPath, [cli, 'company', 'projects', '--json'], {
      cwd: root,
      encoding: 'utf8',
    })

    expect(JSON.parse(result.stdout)).toMatchObject({ ok: false, error: { code: 'not_a_project' } })
  })
})

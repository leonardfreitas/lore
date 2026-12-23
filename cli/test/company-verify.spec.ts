import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { assetsFor } from '../../engine/src/assets.ts'
import { initCompany } from '../../engine/src/company.ts'
import {
  companyVerifiedText,
  EVERY_FEATURE,
  verifyCases,
  verifyCompany,
} from '../../engine/src/company-verify.ts'
import { resolveAnswers } from '../../engine/src/questions.ts'
import { WORKFLOW_PATH } from '../../engine/src/sums.ts'

// `lore company verify` (plan.md, step 5, item 4): each preset, or each template the company changes, generated from
// the working copy and verified.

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

const roots: string[] = []

function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Expected a value')
  return value
}

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await rm(root, { recursive: true, force: true })
  }
})

async function company(files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'lore-company-verify-'))
  roots.push(root)
  const work = join(root, 'acme')

  await initCompany({ knowledge, target: work, name: 'Acme' })
  for (const [path, text] of Object.entries(files)) {
    await write(join(work, path), text)
  }
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Start'], work)

  return work
}

describe('the projects lore company verify generates', () => {
  it('is one per preset, what a preset leaves out answered with every feature', async () => {
    const work = await company({
      '.lore/presets/Saas_App.json': JSON.stringify({ types: ['api', 'web'], mcp: false }),
      '.lore/presets/site.json': JSON.stringify({ types: ['web:next'], architecture: 'alone' }),
      '.lore/templates/api/src/acme.ts': 'export const acme = true\n',
    })
    const cases = await verifyCases(work)

    // The company changes the api template, which a basic API receives too.
    expect(cases.map((each) => [each.name, each.from])).toEqual([
      ['Saas_App', 'preset'],
      ['site', 'preset'],
      ['basic-api', 'template'],
    ])

    const folder = await mkdtemp(join(tmpdir(), 'lore-company-verify-'))
    roots.push(folder)
    const saas = await resolveAnswers(defined(cases[0]).flags, EVERY_FEATURE, folder)

    expect(saas.name).toBe('verify-saas-app')
    expect(saas.architecture).toBe('monorepo')
    expect(saas.mcp).toBe(false)
    expect(saas.multiTenant).toBe(true)
    expect(saas.languages).toEqual(['en', 'pt-BR', 'es-419'])
    expect(saas.signIn).toEqual(['password', 'email-code', 'phone-code'])
    expect(saas.email).toBe(true)
    expect(saas.social).toEqual(['google', 'apple'])

    const site = await resolveAnswers(defined(cases[1]).flags, EVERY_FEATURE, folder)

    expect(site.apps).toEqual([{ name: 'web', type: 'web', framework: 'next' }])
    expect(site.architecture).toBe('alone')

    const basic = await resolveAnswers(defined(cases[2]).flags, EVERY_FEATURE, folder)

    expect(basic.apps).toEqual([
      { name: 'api', type: 'api' },
      { name: 'basic', type: 'api' },
    ])
    expect(basic.architecture).toBe('monorepo')
  })

  it('is, without presets, one per template the company changes', async () => {
    const work = await company({
      '.lore/templates/web-astro/src/acme.ts': 'export const acme = true\n',
      '.lore/templates/worker-vps/src/acme.ts': 'export const acme = true\n',
      '.lore/templates/workspace/acme.md': '# Acme\n',
    })
    const cases = await verifyCases(work)

    expect(cases.map((each) => [each.name, each.flags.types, each.flags.monorepo])).toEqual([
      ['web-astro', 'web:astro', false],
      ['worker-vps', 'api,worker:vps', true],
      ['workspace', 'api,web', true],
    ])
  })

  it('is none for a company with neither, which says so', async () => {
    const work = await company()

    expect(await verifyCases(work)).toEqual([])
    expect(companyVerifiedText({ company: 'Acme', cases: [] })).toContain(
      'has no presets and changes none',
    )
  })
})

describe('lore company verify', () => {
  it('generates from the working copy, runs the script on each, and keeps only what failed', async () => {
    const work = await company({
      '.lore/presets/api.json': JSON.stringify({ types: ['api'], architecture: 'alone' }),
      '.lore/presets/good.json': JSON.stringify({ types: ['api'], architecture: 'alone' }),
      '.lore/presets/broken.json': JSON.stringify({ types: ['api'], architecture: 'alone' }),
      '.lore/templates/api/src/acme.ts': 'export const acme = true\n',
    })
    // Uncommitted, as a change is before its pull request: the working copy is what is verified.
    await write(join(work, '.lore/company/defaults/api/naming.md'), '# Naming at Acme\n')
    const scripts = await mkdtemp(join(tmpdir(), 'lore-company-verify-'))
    roots.push(scripts)
    const script = join(scripts, 'verify.mjs')
    const calls = join(scripts, 'calls.jsonl')

    // A stand-in for cli/scripts/verify.mjs: what it was given, and whether the company's files reached the project.
    await writeFile(
      script,
      `import { appendFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const [target, ...rest] = process.argv.slice(2)
appendFileSync(${JSON.stringify(calls)}, JSON.stringify({
  target,
  rest,
  template: existsSync(join(target, 'src', 'acme.ts')),
  rule: existsSync(join(target, '.lore', 'company', 'defaults', 'api', 'naming.md')),
}) + '\\n')
process.exit(target.endsWith('broken') ? 1 : 0)
`,
    )

    const lines: string[] = []
    const verified = await verifyCompany({
      root: work,
      assets: assetsFor(),
      script,
      install: false,
      output: () => {},
      announce: (line) => lines.push(line),
    })
    const recorded = (await readFile(calls, 'utf8'))
      .trim()
      .split('\n')
      .map(
        (line) =>
          JSON.parse(line) as { target: string; rest: string[]; template: boolean; rule: boolean },
      )

    expect(recorded.map((each) => [each.rest, each.template, each.rule])).toEqual([
      [['--types', 'api', '--architecture', 'alone'], true, true],
      [['--types', 'api', '--architecture', 'alone'], true, true],
      [['--types', 'api', '--architecture', 'alone'], true, true],
      [['--types', 'api', '--architecture', 'monorepo'], false, true],
    ])
    expect(lines).toEqual([
      'The preset api: api, alone.',
      'The preset broken: api, alone.',
      'The preset good: api, alone.',
      'The template basic-api: api, basic (api), monorepo.',
    ])
    // A preset named after a type still makes a project, though a workspace keeps that name for its app.
    expect(verified.cases.map((each) => [each.name, each.passed])).toEqual([
      ['api', true],
      ['broken', false],
      ['good', true],
      ['basic-api', true],
    ])

    const [, broken, good] = verified.cases
    const kept = defined(broken?.kept)
    roots.push(join(kept, '..'))

    expect(existsSync(kept)).toBe(true)
    expect(existsSync(defined(recorded[2]).target)).toBe(false)
    expect(good?.kept).toBeUndefined()

    const config = JSON.parse(await readFile(join(kept, '.lore', 'config.json'), 'utf8'))

    expect(config.company).toEqual({
      repository: work,
      revision: git(['rev-parse', 'HEAD'], work).trim(),
    })
    expect(companyVerifiedText(verified)).toContain(`✗ broken: failed; the project is kept in`)
  })

  it('is refused outside a company, and with a version of Lore other than its own', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'lore-company-verify-'))
    roots.push(outside)
    const run = (cwd: string) =>
      spawnSync(process.execPath, [cli, 'company', 'verify', '--json'], { cwd, encoding: 'utf8' })

    expect(JSON.parse(run(outside).stdout).error.code).toBe('not_a_project')

    const work = await company()
    const path = join(work, '.lore', 'config.json')
    const config = JSON.parse(await readFile(path, 'utf8'))
    await writeFile(path, JSON.stringify({ ...config, lore: '0.0.1' }))

    expect(JSON.parse(run(work).stdout).error.code).toBe('version_mismatch')
  })

  it('runs in the CI of the repository lore company init writes', async () => {
    const work = await company()
    const workflow = await readFile(join(work, WORKFLOW_PATH), 'utf8')

    expect(workflow).toContain('npm install --global "@leonardfreitas/lore@$(node -p')
    expect(workflow).toContain('run: lore check')
    expect(workflow).toContain('run: lore company verify')
  })
})

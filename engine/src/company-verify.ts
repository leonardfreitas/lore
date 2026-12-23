import { type StdioOptions, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TEMPLATE_FOLDERS } from './apps.ts'
import type { Asker } from './asker.ts'
import type { Assets } from './assets.ts'
import { originOf } from './check.ts'
import type { ChildOutput } from './command.ts'
import { presetsOf, readCompany, readPreset } from './company.ts'
import { templatesOf } from './compose.ts'
import { SIGN_IN_METHODS, SOCIAL_PROVIDERS } from './features.ts'
import { generate } from './generate.ts'
import { LANGUAGES } from './languages.ts'
import { CliError } from './output.ts'
import { applyPreset, type Flags, resolveAnswers } from './questions.ts'
import { filesUnder } from './sums.ts'
import { cliVersion } from './version.ts'

// `lore company verify` (plan.md, step 5): every project a company's repository can start, generated from its working
// copy as it stands and verified as Lore's CI verifies its own, so a template of the company's that breaks a project
// fails the company's pull request rather than the next project started from it.

/** One project to generate: a preset of the company's, or, without presets, a template it changes. */
export type VerifyCase = { name: string; from: 'preset' | 'template'; flags: Flags }

export type VerifiedCase = {
  name: string
  from: VerifyCase['from']
  types: string[]
  architecture: 'alone' | 'monorepo'
  passed: boolean
  // Where a project that failed is kept, to be read.
  kept?: string
}

export type CompanyVerified = { company: string; cases: VerifiedCase[] }

function noFlags(name: string): Flags {
  return {
    name,
    types: undefined,
    apps: undefined,
    alone: false,
    monorepo: false,
    multiTenant: false,
    singleTenant: false,
    multiLanguage: false,
    singleLanguage: false,
    languages: undefined,
    mcp: false,
    noMcp: false,
    signIn: undefined,
    email: false,
    noEmail: false,
    social: undefined,
    noSocial: false,
  }
}

/**
 * What a template folder is verified in: alone where it can stand alone. A worker calls an API, so it stands beside
 * one, and the workspace's own files are proved by an API and a web app.
 */
function templateFlags(folder: string): Pick<Flags, 'types' | 'alone' | 'monorepo'> {
  if (folder === 'workspace') {
    return { types: 'api,web', alone: false, monorepo: true }
  }

  if (folder.startsWith('worker-')) {
    return { types: `api,worker:${folder.slice('worker-'.length)}`, alone: false, monorepo: true }
  }

  if (folder.startsWith('web-')) {
    return { types: `web:${folder.slice('web-'.length)}`, alone: true, monorepo: false }
  }

  return { types: folder, alone: true, monorepo: false }
}

// A project's name: lowercase letters, digits and hyphens, after `verify-`, so a preset or a template named `api`
// does not take a name a workspace keeps for its apps.
function projectName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')

  return cleaned === '' ? 'verify' : `verify-${cleaned}`
}

/**
 * The projects to verify: one per preset; without presets, one per template the company changes; and, when it changes
 * the api template, a workspace with a basic API after the first. A company that
 * changes nothing of Lore's templates and has no presets starts Lore's projects, which Lore's CI already proves.
 */
export async function verifyCases(root: string): Promise<VerifyCase[]> {
  const templates = join(root, '.lore', 'templates')
  // A company's api template reaches every API, a basic API too, so a project with one after the first proves it
  // still holds with sign-in cut.
  const basicApi: VerifyCase[] =
    filesUnder(templates, 'api').length > 0
      ? [
          {
            name: 'basic-api',
            from: 'template',
            flags: {
              ...noFlags(projectName('basic-api')),
              types: 'api',
              apps: ['basic=api'],
              monorepo: true,
            },
          },
        ]
      : []
  const presets = await presetsOf(root)

  if (presets.length > 0) {
    const cases: VerifyCase[] = []

    for (const preset of presets) {
      const read = await readPreset(root, preset).catch((error: unknown) => {
        throw new CliError('invalid_input', error instanceof Error ? error.message : String(error))
      })

      cases.push({
        name: preset,
        from: 'preset',
        flags: applyPreset(noFlags(projectName(preset)), read, preset),
      })
    }

    return [...cases, ...basicApi]
  }

  return [
    ...TEMPLATE_FOLDERS.filter((folder) => filesUnder(templates, folder).length > 0).map(
      (folder): VerifyCase => ({
        name: folder,
        from: 'template',
        flags: { ...noFlags(projectName(folder)), ...templateFlags(folder) },
      }),
    ),
    ...basicApi,
  ]
}

/**
 * The answer that turns the most on: what a preset leaves to the person starting the project is verified at its
 * fullest, so every feature's code under the company's templates is generated, cut by no marker.
 */
export const EVERY_FEATURE: Asker = {
  name: async () => 'project',
  types: async () => ['api', 'web', 'mobile', 'worker'],
  architecture: async () => 'monorepo',
  apps: async (defaults) => defaults,
  framework: async () => 'vite',
  multiTenant: async () => true,
  multiLanguage: async () => true,
  language: async () => LANGUAGES[0],
  languages: async () => [...LANGUAGES],
  mcp: async () => true,
  signIn: async () => [...SIGN_IN_METHODS],
  email: async () => true,
  social: async () => [...SOCIAL_PROVIDERS],
  accounts: async () => 'self',
}

async function revisionOf(root: string): Promise<string> {
  const finished = await capture('git', ['rev-parse', 'HEAD'], root)

  if (!finished.ok) {
    throw new CliError(
      'invalid_input',
      `${root} has no commit yet: a project records the company's commit it follows. Commit first.`,
    )
  }

  return finished.stdout.trim()
}

function capture(
  command: string,
  args: string[],
  cwd: string,
): Promise<{ ok: boolean; stdout: string }> {
  const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] })
  let stdout = ''

  child.stdout.on('data', (chunk: Buffer) => {
    stdout += chunk.toString()
  })

  return new Promise((done) => {
    child.on('error', () => done({ ok: false, stdout }))
    child.on('close', (status) => done({ ok: status === 0, stdout }))
  })
}

// Node itself runs the script, never through a shell, so a Windows path is passed as it is.
function runScript(script: string, args: string[], output: ChildOutput): Promise<boolean> {
  const stdio: StdioOptions =
    output === 'inherit'
      ? 'inherit'
      : output === 'stderr'
        ? ['ignore', 2, 2]
        : ['ignore', 'pipe', 'pipe']
  const child = spawn(process.execPath, [script, ...args], { stdio })

  if (typeof output === 'function') {
    child.stdout?.on('data', (chunk: Buffer) => output(chunk.toString()))
    child.stderr?.on('data', (chunk: Buffer) => output(chunk.toString()))
  }

  return new Promise((done) => {
    child.on('error', () => done(false))
    child.on('close', (status) => done(status === 0))
  })
}

/**
 * Generates each case from the company's working copy, its templates laid on Lore's and its rules in `.lore/`, and
 * runs `script` (Lore's `cli/scripts/verify.mjs`) on it. A project that passes is removed; one that fails is kept.
 */
export async function verifyCompany({
  root,
  assets,
  script,
  install = true,
  output = 'inherit',
  announce = () => {},
}: {
  root: string
  assets: Assets
  script: string
  install?: boolean
  output?: ChildOutput
  announce?: (line: string) => void
}): Promise<CompanyVerified> {
  const config = await readCompany(root)

  if (config === undefined) {
    throw new CliError('not_a_company', `${root} is not a company's repository.`)
  }

  const running = cliVersion()

  if (config.lore !== running) {
    throw new CliError(
      'version_mismatch',
      `${config.company}'s rules hold Lore ${config.lore}'s, and this is Lore ${running}: verify with Lore ${config.lore}, as the company's projects are generated with it.`,
    )
  }

  if (!existsSync(script)) {
    throw new CliError('failed', `Cannot find ${script}.`)
  }

  const cases = await verifyCases(root)
  const link = { repository: (await originOf(root)) ?? root, revision: await revisionOf(root) }
  const templates = templatesOf(assets.templates, { templates: join(root, '.lore', 'templates') })
  const knowledge = { lore: join(root, '.lore', 'lore'), company: join(root, '.lore', 'company') }
  const verified: VerifiedCase[] = []

  for (const each of cases) {
    const folder = await mkdtemp(join(tmpdir(), 'lore-verify-'))
    const what = `${each.from === 'preset' ? 'The preset' : 'The template'} ${each.name}`
    let types: string[] = []
    let architecture: VerifiedCase['architecture'] = each.flags.monorepo ? 'monorepo' : 'alone'
    let target: string | undefined
    let passed = false

    try {
      const {
        target: at,
        warnings: _,
        ...answers
      } = await resolveAnswers(each.flags, EVERY_FEATURE, folder)

      target = at
      types = answers.types
      architecture = answers.architecture
      announce(
        `${what}: ${answers.apps.map((app) => (app.name === app.type ? app.type : `${app.name} (${app.type})`)).join(', ')}, ${architecture}.`,
      )
      await generate({
        templates,
        knowledge,
        target,
        answers: { ...answers, company: link },
        install,
        childOutput: output,
      })
      passed = await runScript(
        script,
        [target, '--types', types.join(','), '--architecture', architecture],
        output,
      )
    } catch (error: unknown) {
      announce(`${what}: ${error instanceof Error ? error.message : String(error)}`)
    }

    // A project that failed stays to be read; one that never got written leaves nothing behind.
    const kept = !passed && target !== undefined && existsSync(target) ? target : undefined

    if (kept === undefined) {
      await rm(folder, { recursive: true, force: true })
    }

    verified.push({
      name: each.name,
      from: each.from,
      types,
      architecture,
      passed,
      ...(kept === undefined ? {} : { kept }),
    })
  }

  return { company: config.company, cases: verified }
}

export function companyVerifiedText({ company, cases }: CompanyVerified): string {
  if (cases.length === 0) {
    return `${company} has no presets and changes none of Lore's templates: its projects are Lore's, which Lore's CI proves.`
  }

  const lines = cases.map((each) =>
    each.passed
      ? `  ✓ ${each.name}`
      : `  ✗ ${each.name}: failed${each.kept === undefined ? ', before it was written' : `; the project is kept in ${each.kept}`}`,
  )
  const failed = cases.filter((each) => !each.passed).length
  const what = cases[0]?.from === 'preset' ? 'presets' : 'templates'

  return `${company}'s ${what}, each generated and verified:\n${lines.join('\n')}\n${failed === 0 ? 'Every one passed.' : `${failed} of ${cases.length} failed.`}`
}

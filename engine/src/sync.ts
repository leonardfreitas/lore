import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { appsOf } from './apps.ts'
import { commitAll, own, refuseUnfit, startBranch } from './branch.ts'
import type { ChildOutput } from './command.ts'
import { type CompanyRules, companyAt, readCompany } from './company.ts'
import { templatesOf } from './compose.ts'
import { type Answers, type CompanyLink, writeContext } from './context.ts'
import { findProjectRoot, readConfig } from './database.ts'
import { generate } from './generate.ts'
import { validateProjectName } from './names.ts'
import { CliError } from './output.ts'
import { loreClone } from './root.ts'
import { filesUnder, writeSums, writeWorkflow } from './sums.ts'
import { cliVersion, PACKAGE } from './version.ts'

// The first version of Lore, and so the oldest a project can be synced from.
const FLOOR = '1.0.0'

// The first version published to npm: an older one's CLI comes only from its tag in Lore's clone.
const NPM_FLOOR = '1.5.0'

// Where the last sync's report and prompt live, in a project's `.lore/` or a company's; each sync replaces them, and
// Git keeps the earlier ones.
const SYNC_PATH = '.lore/sync'
const SYNC = join('.lore', 'sync')

type Version = [number, number, number]

function parse(version: string): Version {
  const [major = 0, minor = 0, patch = 0] = version.split('-')[0]?.split('.').map(Number) ?? []

  return [major, minor, patch]
}

export function compareVersions(a: string, b: string): number {
  const [x, y] = [parse(a), parse(b)]

  for (let index = 0; index < 3; index++) {
    const difference = (x[index] ?? 0) - (y[index] ?? 0)

    if (difference !== 0) {
      return Math.sign(difference)
    }
  }

  return 0
}

// `.lore/config.json` as the version that wrote it left it: which fields it has says which flags that version knew.
type RawConfig = {
  lore?: string
  types: string[]
  apps: { name: string; type: string; framework?: string; path?: string }[]
  architecture: 'alone' | 'monorepo'
  multiTenant: boolean
  multiLanguage?: boolean
  languages?: string[]
  mcp?: boolean
  signIn?: string[]
  email?: boolean
  social?: string[]
  adopted?: boolean
  accounts?: string
}

function readRaw(root: string): RawConfig {
  return JSON.parse(readFileSync(join(root, '.lore', 'config.json'), 'utf8')) as RawConfig
}

/**
 * The flags that make the project's own version answer as this project did: each answer its config holds, and none
 * that version did not know. A field appears in the config from the release that asked it, so its presence is the
 * test.
 */
export function flagsFor(raw: RawConfig): string[] {
  const entry = (app: { type: string; framework?: string }) =>
    app.framework === undefined ? app.type : `${app.type}:${app.framework}`
  const apps = raw.apps
  // `--types` comes before every `--app`, so an app named after its type that follows another of its type is named
  // too: it keeps its place, and the first API stays the one that signs people in.
  const unnamed = apps.filter(
    (app, index) =>
      app.name === app.type && !apps.slice(0, index).some((other) => other.type === app.type),
  )
  const named = apps.filter((app) => !unnamed.includes(app))
  const types = [...new Set(apps.map((app) => app.type))]
  const has = (type: string) => types.includes(type)
  const flags = [
    ...(unnamed.length > 0 ? ['--types', unnamed.map(entry).join(',')] : []),
    ...named.flatMap((app) => ['--app', `${app.name}=${entry(app)}`]),
    raw.architecture === 'alone' ? '--alone' : '--monorepo',
    raw.multiTenant ? '--multi-tenant' : '--single-tenant',
  ]

  if (raw.multiLanguage !== undefined) {
    flags.push(raw.multiLanguage ? '--multi-language' : '--single-language')
    flags.push('--languages', (raw.languages ?? ['en']).join(','))
  }

  if (raw.mcp !== undefined && has('api') && has('web')) {
    flags.push(raw.mcp ? '--mcp' : '--no-mcp')
  }

  if (raw.signIn !== undefined && has('api')) {
    flags.push('--sign-in', raw.signIn.join(','))
  }

  if (raw.email !== undefined && has('api') && (raw.signIn ?? ['password']).includes('password')) {
    flags.push(raw.email ? '--email' : '--no-email')
  }

  // Asked from 1.3.0, so a config without it was written by a version that never knew the flag.
  if (raw.accounts !== undefined && has('api')) {
    flags.push('--accounts', raw.accounts)
  }

  if (raw.social !== undefined && has('api') && (has('web') || has('mobile'))) {
    flags.push(...(raw.social.length > 0 ? ['--social', raw.social.join(',')] : ['--no-social']))
  }

  return flags
}

// The name both references are generated under: the project's own, so a line naming it reads the same in the patch.
function nameOf(root: string): string {
  const candidates = [basename(root)]

  try {
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      name?: string
    }

    if (manifest.name !== undefined) {
      candidates.unshift(manifest.name.replace(/^@[^/]+\//, ''))
    }
  } catch {}

  return candidates.find((name) => validateProjectName(name) === undefined) ?? 'project'
}

/**
 * How the reference at the project's own version is made: `lore new`, or `lore init` for an adopted project, run by
 * that version's CLI. Tests replace it.
 */
export type OldReference = (version: string, args: string[], cwd: string) => Promise<void>

type Captured = { status: number | null; stdout: string; stderr: string }

// A long child whose output is read, not shown, run without holding the event loop. pnpm is a .cmd file on
// Windows, which Node starts only through a shell.
function capture(
  command: string,
  args: string[],
  { cwd, shell = false }: { cwd: string; shell?: boolean },
): Promise<Captured> {
  const child = spawn(command, args, { cwd, shell, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdout = ''
  let stderr = ''

  child.stdout.on('data', (chunk: Buffer) => {
    stdout += chunk.toString()
  })
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString()
  })

  return new Promise((done) => {
    child.on('error', (error) => done({ status: null, stdout, stderr: error.message }))
    child.on('close', (status) => done({ status, stdout, stderr }))
  })
}

// A reference run ends with the old CLI's `--json` document; anything but `ok` is that version failing.
function expectReference(version: string, result: Captured, fallback: string, hint: string): void {
  const document = (() => {
    try {
      return JSON.parse(result.stdout.trim().split('\n').at(-1) ?? '') as {
        ok: boolean
        error?: { message: string }
      }
    } catch {
      return undefined
    }
  })()

  if (result.status !== 0 || document?.ok !== true) {
    throw new CliError(
      'reference_failed',
      `Lore ${version} could not generate this project's reference: ${document?.error?.message ?? (result.stderr.trim() || fallback)}. ${hint}`,
    )
  }
}

// `lore new` formats what it generated with the project's Biome once it is installed, and a reference is never
// installed. Formatted with the project's own Biome, the references differ from the project only where the team
// changed something: otherwise every hunk's context would differ by the formatter alone, and `git apply` would
// refuse the patch. A project that was never installed was never formatted either.
export async function formatLike(root: string, tree: string): Promise<void> {
  const biome = join(
    root,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'biome.cmd' : 'biome',
  )

  if (!existsSync(biome)) {
    return
  }

  // What is left to fix by hand is not the formatter's to settle, so its exit code is not ours either.
  await capture(biome, ['check', '--write'], { cwd: tree, shell: process.platform === 'win32' })
}

// The version's package, installed from npm into a folder of its own, and its CLI run.
export const fromNpm: OldReference = async (version, args, cwd) => {
  const prefix = mkdtempSync(join(tmpdir(), 'lore-reference-'))

  try {
    const install = await capture(
      'npm',
      [
        'install',
        '--prefix',
        prefix,
        '--omit=dev',
        '--ignore-scripts',
        '--prefer-offline',
        '--no-audit',
        '--no-fund',
        '--loglevel=error',
        `${PACKAGE}@${version}`,
      ],
      { cwd: prefix, shell: process.platform === 'win32' },
    )

    if (install.status !== 0) {
      throw new CliError(
        'reference_failed',
        `Lore ${version} could not be installed from npm: ${install.stderr.trim() || install.stdout.trim() || 'npm install failed'}. Check that this machine reaches registry.npmjs.org.`,
      )
    }

    // `node` from the PATH: the engine's own process may not be Node.
    const cli = join(prefix, 'node_modules', ...PACKAGE.split('/'), 'cli', 'src', 'cli.js')
    const result = await capture('node', [cli, ...args, '--json'], { cwd })

    expectReference(version, result, 'its CLI failed', `It ran from ${PACKAGE}@${version}.`)
  } finally {
    rmSync(prefix, { recursive: true, force: true })
  }
}

// The version's tag, checked out beside the clone, with what its CLI needs installed, and that CLI run.
export const fromTag: OldReference = async (version, args, cwd) => {
  const repository = loreClone()

  if (repository === undefined) {
    throw new CliError(
      'reference_failed',
      `Lore ${version} came before Lore was on npm, so its CLI comes from the tag v${version} of Lore's clone, and this Lore has none. Run it from a clone of https://github.com/leonardfreitas/lore at this version: \`pnpm install\` there, then \`node <clone>/cli/src/cli.ts sync\` in this project.`,
    )
  }

  const checkout = join(mkdtempSync(join(tmpdir(), 'lore-reference-')), 'lore')

  try {
    try {
      git(['worktree', 'add', '--detach', '--quiet', checkout, `v${version}`], repository)
    } catch {
      throw new CliError(
        'reference_failed',
        `Lore ${version} could not be checked out from the tag v${version} of Lore's clone, ${repository}. Run \`git fetch --tags\` there.`,
      )
    }

    const install = await capture(
      'pnpm',
      [
        'install',
        '--frozen-lockfile',
        '--prod',
        '--ignore-scripts',
        '--prefer-offline',
        '--filter',
        '@lore/engine',
        '--filter',
        '@lore/cli',
      ],
      { cwd: checkout, shell: process.platform === 'win32' },
    )

    if (install.status !== 0) {
      throw new CliError(
        'reference_failed',
        `Lore ${version} could not install what its CLI needs: ${install.stderr.trim() || install.stdout.trim() || 'pnpm install failed'}.`,
      )
    }

    // `node` from the PATH: the engine's own process may not be Node.
    const result = await capture(
      'node',
      [join(checkout, 'cli', 'src', 'cli.ts'), ...args, '--json'],
      {
        cwd,
      },
    )

    expectReference(version, result, 'its CLI failed', `It ran from the tag v${version}.`)
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', checkout], { cwd: repository })
    rmSync(dirname(checkout), { recursive: true, force: true })
  }
}

// Each version's CLI from Lore's clone when it holds the version's tag, which works offline, and otherwise from npm,
// which holds every version from NPM_FLOOR on.
export const fromRelease: OldReference = (version, args, cwd) => {
  const clone = loreClone()
  const tagged =
    clone !== undefined &&
    spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/tags/v${version}`], { cwd: clone })
      .status === 0

  return tagged || compareVersions(version, NPM_FLOOR) < 0
    ? fromTag(version, args, cwd)
    : fromNpm(version, args, cwd)
}

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=lore', '-c', 'user.email=lore@localhost', ...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
}

// Every file of a tree but its Git folder and anything installed, which neither reference has.
async function copyTree(from: string, to: string): Promise<void> {
  await mkdir(to, { recursive: true })

  for (const entry of readdirSync(from)) {
    if (entry !== '.git' && entry !== 'node_modules') {
      await cp(join(from, entry), join(to, entry), { recursive: true })
    }
  }
}

async function emptyBut(directory: string, keep: string[]): Promise<void> {
  for (const entry of readdirSync(directory)) {
    if (!keep.includes(entry)) {
      await rm(join(directory, entry), { recursive: true, force: true })
    }
  }
}

// What each release changed, from docs/upgrading.md: every section after the project's version up to this one.
export function notesBetween(text: string, from: string, to: string): string {
  const start = text.indexOf('## What changed, release by release')

  if (start === -1) {
    return ''
  }

  const sections = text
    .slice(start)
    .split(/^(?=### \d+\.\d+\.\d+\s*$)/m)
    .slice(1)

  return sections
    .filter((section) => {
      const version = /^### (\d+\.\d+\.\d+)/.exec(section)?.[1] ?? '0.0.0'

      return compareVersions(version, from) > 0 && compareVersions(version, to) <= 0
    })
    .map((section) => section.replace(/^## .*$[\s\S]*/m, '').trim())
    .join('\n\n')
}

/** A company's commits a project moved between, and the decisions merged in between. */
type CompanyMove = { name: string; repository: string; from: string; to: string }

export type Synced = {
  from: string
  to: string
  // Set for a project that follows a company: the commits it moved between.
  company?: CompanyMove
  upToDate: boolean
  adopted: boolean
  // The branch the sync committed on.
  branch?: string
  // Root-relative, with `/`: where the report went.
  report?: string
  // The `.lore/` documents that changed, as `git diff --name-status` lists them.
  context: string[]
  // The files code.patch touches; none for an adopted project, or within one version of Lore.
  code: string[]
  // The `.lore/` files the team had changed from what it was given.
  teamEdits: string[]
  // Files carried over as they were, since the team never changed them: AGENTS.md, CLAUDE.md, `.context/INDEX.md`.
  applied: string[]
  // The company's decision files merged since the commit the project followed.
  decisions: string[]
  warnings: string[]
  prompt?: string
}

const short = (revision: string) => revision.slice(0, 7)

// What a sync moved, in a line: Lore's version, the company's commit, or both.
function moves(synced: { from: string; to: string; company?: CompanyMove }): string[] {
  return [
    ...(synced.company === undefined
      ? []
      : [
          `${synced.company.name}'s rules from ${short(synced.company.from)} to ${short(synced.company.to)}`,
        ]),
    ...(synced.from === synced.to ? [] : [`Lore from ${synced.from} to ${synced.to}`]),
  ]
}

// What the two references of a project's sync were generated from: Lore's two versions, each with the company's
// templates at its commit when the project follows one.
function referencesOf(synced: { from: string; to: string; company?: CompanyMove }): string {
  const company = synced.company

  if (company === undefined) {
    return `Lore ${synced.from} and ${synced.to}`
  }

  const at = (version: string, revision: string) =>
    `Lore ${version} with ${company.name}'s templates at ${short(revision)}`

  return `${at(synced.from, company.from)} and ${at(synced.to, company.to)}`
}

// The prompt that starts an assistant on a project's sync, which differs for an adopted project and with nothing to
// patch.
export function syncPrompt(synced: {
  from: string
  to: string
  company?: CompanyMove
  adopted: boolean
  code: boolean
  rules: boolean
  teamEdits: boolean
}): string {
  const steps: string[] = []

  if (synced.adopted) {
    steps.push(
      'Bring the changed conventions in as .lore/core/adoption.md says: in new code, and in the code each request touches. Do not sweep the project; tell me if a change is large enough to plan on its own.',
    )
  } else if (synced.code) {
    steps.push(
      `Apply ${SYNC_PATH}/code.patch, which is what ${referencesOf(synced)} generate differently for this project's answers. Try \`git apply --3way\`, and resolve what does not apply by hand, keeping what the team changed on purpose. A file the project removed on purpose, such as the database setup after \`lore clean\`, stays removed.`,
    )
  }

  if (!synced.adopted && synced.company !== undefined && synced.rules) {
    steps.push(
      "Bring the code in line with the company's rules that changed, as the decisions quoted in SYNC.md explain. Propose each change before making it, and make the ones I confirm; tell me if one is large enough to plan on its own.",
    )
  }

  if (synced.teamEdits) {
    steps.push(
      'SYNC.md lists what the team had changed in the old .lore/, which the new one replaced. Propose each change that still matters as a rule for .context/, as .lore/core/context.md says, and write the ones I confirm.',
    )
  }

  // What Lore or the company came to say leaves the project once `.lore/` says it.
  steps.push(
    "Compare the rules in .context/ with the new .lore/. Propose removing each rule .lore/ now says the same way, one line each, and remove only the ones I confirm, with their lines in .context/INDEX.md. Where only part of a file is covered, propose removing only that part. A rule that says something different from .lore/ stays: it is this project's choice.",
  )

  if (!synced.adopted && (synced.code || (synced.company !== undefined && synced.rules))) {
    steps.push(
      "Run the project's checks (lint, typecheck, tests) and fix what the sync broke. Stop and ask before anything the report says needs a decision, such as a migration or a change people using the app will notice.",
    )
  }

  const numbered = steps.map((step, index) => `${index + 1}. ${step}`).join('\n')
  const pending = !synced.adopted && (synced.code || (synced.company !== undefined && synced.rules))

  return `Lore synced this project, on a branch of its own: ${moves(synced).join(', and ')}. Its .lore/ rules are already the new ones${pending ? '; its code is not' : ''}. Read ${SYNC_PATH}/SYNC.md first: it says what changed and why.${numbered === '' ? '' : `\n\n${numbered}`}

Answer in the language I usually write to you in, whatever this prompt's.`
}

function report(synced: {
  from: string
  to: string
  company?: CompanyMove
  branch: string
  adopted: boolean
  notes: string
  decisions: { file: string; text: string }[]
  context: string[]
  teamDiff: string
  code: string[]
  applied: string[]
}): string {
  const company = synced.company
  const decisions =
    company === undefined
      ? ''
      : `## ${company.name}'s decisions since ${short(company.from)}

${
  synced.decisions.length === 0
    ? 'None: the rules changed without a decision file.'
    : synced.decisions
        .map(({ file, text }) => `### ${file}\n\n${text.replace(/^#+ .*\n+/, '').trim()}`)
        .join('\n\n')
}

`
  const notes =
    synced.from === synced.to
      ? ''
      : `## What changed in Lore, release by release

${synced.notes === '' ? 'No notes were written for these releases.' : synced.notes.replace(/^### /gm, '### Lore ')}

`
  const context =
    synced.context.length === 0
      ? 'None.'
      : `${synced.context.map((line) => `- \`${line.replace(/\t/g, '` `')}\``).join('\n')}\n\nThe full difference is in \`context.patch\`, kept for reference: it is already applied.`
  const team =
    synced.teamDiff === ''
      ? 'Nothing: every file was as it was given.'
      : `The sync replaced these files. What the team had changed, against what it was given:\n\n\`\`\`diff\n${synced.teamDiff.trimEnd()}\n\`\`\``
  const code = synced.adopted
    ? 'This project was adopted with `lore init`, so its code is its own and there is no patch. The rules above apply as `.lore/core/adoption.md` says.'
    : synced.code.length === 0
      ? `${referencesOf(synced)} generate the same code for this project's answers: there is nothing to patch.`
      : `\`code.patch\` holds what ${referencesOf(synced)} generate differently for this project's answers, ${synced.code.length} file${synced.code.length === 1 ? '' : 's'}:\n\n${synced.code.map((file) => `- \`${file}\``).join('\n')}`
  const applied =
    synced.applied.length === 0
      ? ''
      : `\n\nCarried over as they were, since the team had not changed them: ${synced.applied.map((file) => `\`${file}\``).join(', ')}.`

  return `# Sync: ${moves(synced).join(', and ')}

Written by \`lore sync\`, on the branch \`${synced.branch}\`. \`.lore/\` is already the new one${synced.adopted || synced.code.length === 0 ? '' : '; the code is not, until code.patch is applied'}.

${decisions}${notes}## Rules updated in .lore/

${context}

## What the team had changed in .lore/

${team}

## Code

${code}${applied}
`
}

/** The prompt of the last sync, in a project or a company's repository, as it was printed then. */
export function lastSyncPrompt(cwd: string): string {
  const file = join(findProjectRoot(cwd), SYNC, 'PROMPT.md')

  if (!existsSync(file)) {
    throw new CliError(
      'no_sync',
      `This has not been synced: ${SYNC_PATH}/PROMPT.md does not exist.`,
    )
  }

  return readFileSync(file, 'utf8').trimEnd()
}

// The company's rules a project follows at a commit, or a refusal that says why they cannot be had.
async function companyFor(
  link: Pick<CompanyLink, 'repository'>,
  home: string | undefined,
  revision?: string,
): Promise<CompanyRules> {
  try {
    return await companyAt({
      address: link.repository,
      ...(revision === undefined ? {} : { revision }),
      ...(home === undefined ? {} : { home }),
      fetching: revision === undefined ? 'strict' : 'none',
    })
  } catch (error) {
    throw new CliError(
      'company_unavailable',
      `${link.repository} could not be read: ${error instanceof Error ? error.message.trim() : String(error)}. \`lore sync\` brings the company's latest rules, so it needs to reach them.`,
    )
  }
}

/**
 * The decisions a company merged between two commits: the files `.lore/decisions/` gained, with what each says at the
 * later one.
 */
function decisionsBetween(
  folder: string,
  from: string,
  to: string,
): { file: string; text: string }[] {
  return git(['diff', '--name-only', '--diff-filter=A', from, to, '--', '.lore/decisions'], folder)
    .split('\n')
    .filter((file) => file.endsWith('.md') && basename(file) !== 'README.md')
    .sort()
    .map((file) => ({ file: basename(file), text: git(['show', `${to}:${file}`], folder) }))
}

/**
 * `lore sync` in a project: its `.lore/` renewed from its company's latest rules, or Lore's alone, at this CLI's
 * version, and what changed in its code, when Lore's version did, written as a patch for its assistant. All of it is
 * one commit on a branch of its own.
 */
export async function syncProject({
  cwd,
  templates,
  knowledge,
  notes,
  childOutput = 'inherit',
  oldReference,
  home,
}: {
  cwd: string
  templates: string
  knowledge: string
  notes: string
  childOutput?: ChildOutput
  oldReference?: OldReference
  // Where the companies' clones live; the default is companiesHome()'s.
  home?: string
}): Promise<Synced> {
  const root = findProjectRoot(cwd)
  const raw = readRaw(root)
  const config = readConfig(root)
  const from = raw.lore ?? FLOOR
  const to = cliVersion()
  const adopted = raw.adopted === true
  const link = config.company
  const base = {
    from,
    to,
    adopted,
    context: [],
    code: [],
    teamEdits: [],
    applied: [],
    decisions: [],
    warnings: [],
  }

  if (compareVersions(from, to) > 0) {
    throw new CliError(
      'project_newer',
      `This project was written by Lore ${from}, newer than this CLI, ${to}. Update Lore's clone with \`git pull\` first.`,
    )
  }

  if (compareVersions(from, FLOOR) < 0) {
    throw new CliError(
      'too_old',
      `Lore starts at ${FLOOR}, and this project says it was written by ${from}. A Prumo project converts with \`lore init\` once it is on Prumo 1.0.0.`,
    )
  }

  const latest = link === undefined ? undefined : await companyFor(link, home)
  let earlier: CompanyRules | undefined
  const work = mkdtempSync(join(tmpdir(), 'lore-sync-'))

  try {
    // The project's code comes from this CLI, and its rules must describe that code.
    if (latest !== undefined && latest.config.lore !== to) {
      throw new CliError(
        'version_mismatch',
        `${latest.config.company}'s rules are Lore ${latest.config.lore}'s, and this is Lore ${to}. Bring them to ${to} with \`lore sync\` in the company's repository, or install Lore ${latest.config.lore}.`,
      )
    }

    const company: CompanyMove | undefined =
      link === undefined || latest === undefined
        ? undefined
        : {
            name: latest.config.company,
            repository: link.repository,
            from: link.revision,
            to: latest.revision,
          }

    if (compareVersions(from, to) === 0 && (company === undefined || company.from === company.to)) {
      return { ...base, ...(company === undefined ? {} : { company }), upToDate: true }
    }

    const branch = company === undefined ? `lore/sync-${to}` : `lore/sync-${short(company.to)}`
    refuseUnfit(root, branch)

    const name = nameOf(root)
    const reference = oldReference ?? fromRelease
    const oldParent = join(work, 'old')
    const oldTarget = join(oldParent, name)
    const newTarget = join(work, 'new', name)
    const answers: Answers = { ...config, name, apps: appsOf(config) }
    await mkdir(oldParent, { recursive: true })

    // The two references: what the project was given for these answers, and what it is given now.
    if (adopted) {
      await mkdir(oldTarget, { recursive: true })
      await writeFile(join(oldTarget, 'package.json'), `${JSON.stringify({ name })}\n`)
      await reference(from, ['init', ...flagsFor(raw)], oldTarget)
      await mkdir(newTarget, { recursive: true })
      await writeContext(knowledge, newTarget, { ...answers, adopted: true })
    } else {
      if (company !== undefined && from === to) {
        // Within one version, this CLI is the one that wrote the project, so it rebuilds it from the earlier commit.
        earlier = await companyFor(company, home, company.from)
        await generate({
          templates: templatesOf(templates, earlier),
          knowledge: earlier,
          target: oldTarget,
          answers: {
            ...answers,
            company: { repository: company.repository, revision: company.from },
          },
          install: false,
          childOutput,
        })
      } else {
        await reference(
          from,
          [
            'new',
            name,
            ...flagsFor(raw),
            ...(company === undefined
              ? []
              : ['--company', company.repository, '--company-revision', company.from]),
            '--skip-install',
          ],
          oldParent,
        )
      }

      await generate({
        templates: templatesOf(templates, latest),
        knowledge: latest ?? knowledge,
        target: newTarget,
        answers: {
          ...answers,
          company:
            company === undefined
              ? undefined
              : { repository: company.repository, revision: company.to },
        },
        install: false,
        childOutput,
      })
      await formatLike(root, oldTarget)
      await formatLike(root, newTarget)
    }

    // One repository holds the old reference as a commit, so every difference after it is a plain diff.
    const diff = join(work, 'diff')
    await copyTree(oldTarget, diff)
    git(['init', '--quiet'], diff)
    git(['add', '-A'], diff)
    git(['commit', '--quiet', '--allow-empty', '-m', 'old'], diff)

    // What the team changed in `.lore/`: the project's files over the old reference's.
    const ownFiles = [
      ':(exclude).lore/config.json',
      ':(exclude).lore/INDEX.md',
      ':(exclude).lore/SHA256SUMS',
      ':(exclude).lore/sync',
      ':(exclude).lore/upgrades',
    ]
    await rm(join(diff, '.lore'), { recursive: true, force: true })
    await cp(join(root, '.lore'), join(diff, '.lore'), { recursive: true })
    git(['add', '-A', '--', '.lore'], diff)
    const teamDiff = git(['diff', '--cached', '--', '.lore', ...ownFiles], diff)
    const teamEdits = git(['diff', '--cached', '--name-only', '--', '.lore', ...ownFiles], diff)
      .split('\n')
      .filter(Boolean)
    git(['reset', '--quiet', '--hard'], diff)

    // The new reference over the old: what changed in the rules, and in the code.
    await emptyBut(diff, ['.git'])
    await copyTree(newTarget, diff)
    git(['add', '-A'], diff)

    const context = git(['diff', '--cached', '--name-status', '--', '.lore', ...ownFiles], diff)
      .split('\n')
      .filter(Boolean)
    const contextPatch = git(['diff', '--cached', '--', '.lore', ...ownFiles], diff)

    // The assistants' entry files and `.context/`'s index are carried over when the team never touched them.
    const carried: { file: string; text: string }[] = []

    for (const file of ['AGENTS.md', 'CLAUDE.md']) {
      const old = join(oldTarget, file)
      const mine = join(root, file)

      if (
        !adopted &&
        existsSync(old) &&
        existsSync(mine) &&
        readFileSync(old, 'utf8') === readFileSync(mine, 'utf8')
      ) {
        const fresh = readFileSync(join(newTarget, file), 'utf8')

        if (fresh !== readFileSync(mine, 'utf8')) {
          carried.push({ file, text: fresh })
        }
      }
    }

    if (
      !existsSync(join(root, '.context', 'INDEX.md')) &&
      existsSync(join(newTarget, '.context', 'INDEX.md'))
    ) {
      carried.push({
        file: '.context/INDEX.md',
        text: readFileSync(join(newTarget, '.context', 'INDEX.md'), 'utf8'),
      })
    }

    const applied = carried.map(({ file }) => file)
    const outside = [
      ':(exclude).lore',
      ':(exclude).context',
      ...applied.map((file) => `:(exclude)${file}`),
    ]
    const code = adopted
      ? []
      : git(['diff', '--cached', '--name-only', '--', '.', ...outside], diff)
          .split('\n')
          .filter(Boolean)
    const codePatch =
      adopted || code.length === 0
        ? ''
        : git(['diff', '--cached', '--binary', '--', '.', ...outside], diff)
    const decisions =
      company === undefined || latest === undefined
        ? []
        : decisionsBetween(latest.root, company.from, company.to)
    const prompt = syncPrompt({
      from,
      to,
      ...(company === undefined ? {} : { company }),
      adopted,
      code: codePatch !== '',
      rules: context.length > 0,
      teamEdits: teamEdits.length > 0,
    })

    // Everything is known: now the project changes, on its branch.
    startBranch(root, branch)

    for (const { file, text } of carried) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), text)
    }

    // `.lore/` becomes the new one whole. Earlier reports leave with the old one: Git keeps them.
    const lore = join(root, '.lore')
    await emptyBut(lore, [])

    for (const entry of readdirSync(join(newTarget, '.lore'))) {
      await cp(join(newTarget, '.lore', entry), join(lore, entry), { recursive: true })
    }

    const folder = join(root, SYNC)
    await mkdir(folder, { recursive: true })
    await writeFile(
      join(folder, 'SYNC.md'),
      report({
        from,
        to,
        ...(company === undefined ? {} : { company }),
        branch,
        adopted,
        notes:
          from !== to && existsSync(notes)
            ? notesBetween(await readFile(notes, 'utf8'), from, to)
            : '',
        decisions,
        context,
        teamDiff,
        code,
        applied,
      }),
    )
    await writeFile(join(folder, 'PROMPT.md'), `${prompt}\n`)

    if (contextPatch !== '') {
      await writeFile(join(folder, 'context.patch'), contextPatch)
    }

    if (codePatch !== '') {
      await writeFile(join(folder, 'code.patch'), codePatch)
    }

    commitAll(
      root,
      company === undefined
        ? `Sync with Lore ${to}`
        : `Sync with ${company.name}'s rules at ${short(company.to)}${from === to ? '' : ` and Lore ${to}`}`,
    )

    return {
      from,
      to,
      ...(company === undefined ? {} : { company }),
      upToDate: false,
      adopted,
      branch,
      report: `${SYNC_PATH}/SYNC.md`,
      context,
      code,
      teamEdits,
      applied,
      decisions: decisions.map(({ file }) => file),
      warnings: [],
      prompt,
    }
  } finally {
    await earlier?.release()
    await latest?.release()
    await rm(work, { recursive: true, force: true })
  }
}

export type CompanySynced = {
  from: string
  to: string
  company: string
  upToDate: boolean
  branch?: string
  report?: string
  // Lore's files that changed, as `git diff --name-status` lists them.
  changed: string[]
  // The company's files that replace one of Lore's that changed, to compare with Lore's new one.
  review: string[]
  // The company's templates, as `.lore/templates/api/Dockerfile`, at the path of a file of Lore's templates that
  // changed: what Lore changed is in `.lore/sync/templates.patch`.
  templates: string[]
  prompt?: string
}

/** Reads a file of Lore's templates at one version, as `api/src/main.ts`; undefined when that version had none. */
export type TemplateReader = (path: string) => string | undefined

/** Lore's templates at a version, read into `scratch`; undefined when they cannot be had. */
export type OldTemplates = (version: string, scratch: string) => Promise<TemplateReader | undefined>

// A template's file as Lore ships it: in its npm package, a .gitignore travels as `gitignore`.
function shipped(folder: string, path: string): string | undefined {
  for (const candidate of [path, path.replace(/(^|\/)\.gitignore$/, '$1gitignore')]) {
    const file = join(folder, ...candidate.split('/'))

    if (existsSync(file)) {
      return readFileSync(file, 'utf8')
    }
  }

  return undefined
}

// Lore's templates at a version: from the clone's tag when it holds it, which works offline, and otherwise from the
// version's npm package, unpacked with the system's tar.
export const templatesAt: OldTemplates = async (version, scratch) => {
  const clone = loreClone()
  const tag = `v${version}`

  if (
    clone !== undefined &&
    spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`], { cwd: clone })
      .status === 0
  ) {
    return (path) => {
      const shown = spawnSync('git', ['show', `${tag}:templates/${path}`], {
        cwd: clone,
        encoding: 'utf8',
      })

      return shown.status === 0 ? shown.stdout : undefined
    }
  }

  if (compareVersions(version, NPM_FLOOR) < 0) {
    return undefined
  }

  const packed = await capture(
    'npm',
    ['pack', `${PACKAGE}@${version}`, '--silent', '--pack-destination', scratch],
    { cwd: scratch, shell: process.platform === 'win32' },
  )
  const tarball = packed.stdout.trim().split('\n').at(-1)

  if (packed.status !== 0 || tarball === undefined || tarball === '') {
    return undefined
  }

  const unpacked = await capture('tar', ['-xzf', tarball], { cwd: scratch })

  return unpacked.status === 0
    ? (path) => shipped(join(scratch, 'package', 'templates'), path)
    : undefined
}

/**
 * The company's templates that replace a file of Lore's that changed between two versions, and what Lore changed in
 * them, as a patch over `templates/`. Without the earlier version's templates, every one that replaces a file of
 * Lore's now, and no patch.
 */
async function templatesToReview(
  root: string,
  templates: string,
  from: string,
  oldTemplates: OldTemplates,
): Promise<{ files: string[]; patch: string; unread: boolean }> {
  // A file inside a template's folder: the folder's README is the company's own.
  const own = filesUnder(join(root, '.lore', 'templates')).filter((path) => path.includes('/'))

  if (own.length === 0) {
    return { files: [], patch: '', unread: false }
  }

  const scratch = mkdtempSync(join(tmpdir(), 'lore-templates-'))
  const now = (path: string) => shipped(templates, path)
  const named = (paths: string[]) => paths.map((path) => `.lore/templates/${path}`)

  try {
    const old = await oldTemplates(from, scratch)

    if (old === undefined) {
      return {
        files: named(own.filter((path) => now(path) !== undefined)),
        patch: '',
        unread: true,
      }
    }

    const changed = own.filter((path) => old(path) !== now(path))

    if (changed.length === 0) {
      return { files: [], patch: '', unread: false }
    }

    // One repository holds Lore's files at the earlier version as a commit, so the later ones are a plain diff.
    const repository = join(scratch, 'diff')
    const lay = (read: TemplateReader) => {
      for (const path of changed) {
        const text = read(path)

        if (text !== undefined) {
          mkdirSync(dirname(join(repository, 'templates', path)), { recursive: true })
          writeFileSync(join(repository, 'templates', path), text)
        }
      }
    }

    mkdirSync(repository, { recursive: true })
    git(['init', '--quiet'], repository)
    lay(old)
    git(['add', '-A'], repository)
    git(['commit', '--quiet', '--allow-empty', '-m', 'old'], repository)
    rmSync(join(repository, 'templates'), { recursive: true, force: true })
    lay(now)
    git(['add', '-A'], repository)

    return {
      files: named(changed),
      patch: git(['diff', '--cached', '--', '.'], repository),
      unread: false,
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function companyReport(synced: {
  from: string
  to: string
  branch: string
  notes: string
  changed: string[]
  review: string[]
  templates: string[]
  unread: boolean
}): string {
  const changed =
    synced.changed.length === 0
      ? 'None.'
      : synced.changed.map((line) => `- \`${line.replace(/\t/g, '` `')}\``).join('\n')
  const review =
    synced.review.length === 0
      ? "None: no rule of the company's replaces a file of Lore's that changed."
      : `Each replaces a file of Lore's that changed, at the same path under \`.lore/lore/\`: compare the two. Where Lore's file is gone, the company's is now a rule of its own.\n\n${synced.review.map((file) => `- \`${file}\``).join('\n')}`

  return `# Sync: Lore from ${synced.from} to ${synced.to}

Written by \`lore sync\`, on the branch \`${synced.branch}\`. \`.lore/lore/\` is already Lore ${synced.to}'s.

## What changed in Lore, release by release

${synced.notes === '' ? 'No notes were written for these releases.' : synced.notes.replace(/^### /gm, '### Lore ')}

## Lore's rules that changed

${changed}

## The company's rules to review

${review}

## The company's templates to review

${
  synced.templates.length === 0
    ? "None: no file of the company's templates replaces one of Lore's that changed."
    : synced.unread
      ? `Lore ${synced.from}'s templates could not be read, from npm or a tag of Lore's clone, so these are every file of the company's that replaces one of Lore's: compare each with Lore ${synced.to}'s at the same path under \`templates/\`.\n\n${synced.templates.map((file) => `- \`${file}\``).join('\n')}`
      : `Each replaces a file of Lore's templates that changed, at the same path under \`templates/\`. What Lore changed in it is in \`templates.patch\`. Where Lore's file is gone, the company's is now a file of its own.\n\n${synced.templates.map((file) => `- \`${file}\``).join('\n')}`
}
`
}

export function companySyncPrompt(synced: {
  from: string
  to: string
  review: boolean
  templates: boolean
}): string {
  const steps = [
    ...(synced.review
      ? [
          "For each rule of .lore/company/ that SYNC.md lists, compare it with Lore's new file at the same path under .lore/lore/, and propose what to bring over, one change at a time. Write the ones I confirm, each with its decision in .lore/decisions/, as .lore/decisions/README.md says.",
        ]
      : []),
    ...(synced.templates
      ? [
          `For each file of .lore/templates/ that SYNC.md lists, read what Lore changed in its own file at that path, in ${SYNC_PATH}/templates.patch when it is there, and propose what to bring into the company's, one change at a time. Write the ones I confirm, each with its decision in .lore/decisions/.`,
        ]
      : []),
    'Read the release notes in SYNC.md, and tell me what in them the company may want to decide otherwise, as a rule of its own in .lore/company/. Write nothing I have not confirmed.',
  ]

  return `Lore synced this company's repository from Lore ${synced.from} to ${synced.to}, on a branch of its own: .lore/lore/ is already ${synced.to}'s. Read ${SYNC_PATH}/SYNC.md first: it says what changed and why.

${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}

Answer in the language I usually write to you in, whatever this prompt's.`
}

/**
 * `lore sync` in a company's repository: `.lore/lore/` brought to this CLI's version, with what changed and the
 * company's rules that replace a file of Lore's that changed, as one commit on a branch of its own.
 */
export async function syncCompany({
  cwd,
  templates,
  knowledge,
  notes,
  oldTemplates = templatesAt,
}: {
  cwd: string
  templates: string
  knowledge: string
  notes: string
  oldTemplates?: OldTemplates
}): Promise<CompanySynced> {
  const root = findProjectRoot(cwd)
  const config = await readCompany(root)

  if (config === undefined) {
    throw new CliError('not_a_company', `${root} is not a company's repository.`)
  }

  const from = config.lore
  const to = cliVersion()
  const base = { from, to, company: config.company, changed: [], review: [], templates: [] }

  if (compareVersions(from, to) === 0) {
    return { ...base, upToDate: true }
  }

  if (compareVersions(from, to) > 0) {
    throw new CliError(
      'company_newer',
      `This company's rules are Lore ${from}'s, newer than this CLI, ${to}. Update Lore's clone with \`git pull\` first.`,
    )
  }

  const branch = `lore/sync-${to}`
  refuseUnfit(root, branch)
  startBranch(root, branch)

  const lore = join(root, '.lore', 'lore')
  await rm(lore, { recursive: true, force: true })
  await cp(knowledge, lore, { recursive: true })
  await writeFile(
    join(root, '.lore', 'config.json'),
    `${JSON.stringify({ ...config, lore: to }, null, 2)}\n`,
  )
  await writeSums(join(root, '.lore'), 'company')
  // A company started before Lore wrote the CI's check gets it; one it already has is the company's to keep.
  await writeWorkflow(root, 'company', { onlyIfMissing: true })
  own(['add', '--all', '--', '.lore/lore'], root)

  const changed = execFileSync(
    'git',
    ['diff', '--cached', '--name-status', '--no-renames', '--', '.lore/lore'],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\n')
    .filter(Boolean)
  const review = changed
    .map((line) => line.split('\t')[1] ?? '')
    .map((path) => path.slice('.lore/lore/'.length))
    .filter((path) => !path.startsWith('base/') && !path.startsWith('core/'))
    .map((path) => `.lore/company/${path}`)
    .filter((path) => existsSync(join(root, path)))
  const ofTemplates = await templatesToReview(root, templates, from, oldTemplates)
  const prompt = companySyncPrompt({
    from,
    to,
    review: review.length > 0,
    templates: ofTemplates.files.length > 0,
  })
  const folder = join(root, SYNC)

  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  await writeFile(
    join(folder, 'SYNC.md'),
    companyReport({
      from,
      to,
      branch,
      notes: existsSync(notes) ? notesBetween(await readFile(notes, 'utf8'), from, to) : '',
      changed,
      review,
      templates: ofTemplates.files,
      unread: ofTemplates.unread,
    }),
  )
  await writeFile(join(folder, 'PROMPT.md'), `${prompt}\n`)

  if (ofTemplates.patch !== '') {
    await writeFile(join(folder, 'templates.patch'), ofTemplates.patch)
  }

  commitAll(root, `Bring Lore's rules from ${from} to ${to}`)

  return {
    ...base,
    upToDate: false,
    branch,
    report: `${SYNC_PATH}/SYNC.md`,
    changed,
    review,
    templates: ofTemplates.files,
    prompt,
  }
}

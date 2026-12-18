import { execFile } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { CliError } from './output.ts'
import { writeSums, writeWorkflow } from './sums.ts'
import { cliVersion } from './version.ts'

// A company's repository (plan.md, step 5): its rules on top of Lore's, shared by every project it lists. Everything
// sits in its `.lore/`, so the root stays the company's:
//
//   .lore/config.json   { lore, company }: the version `lore/` came from, and the company's name
//   .lore/lore/         Lore's layers, copied whole, which nobody edits
//   .lore/company/      defaults/, features/ and libs/, at the paths of Lore's: a file of the same name replaces one
//   .lore/decisions/    <YYYY-MM-DD>-<subject>.md, why each rule is what it is
//   .lore/presets/      <name>.json, answers to `lore new`
//   .lore/projects/     <name>.json, each project's Git address
//   .lore/templates/    <template>/, files `lore new` lays on Lore's templates: one at a path of Lore's replaces it

const run = promisify(execFile)

export type CompanyConfig = { lore: string; company: string }

/** The folders a company's `.lore/` holds besides Lore's copy, each told apart in its README. */
export const COMPANY_FOLDERS = ['company', 'decisions', 'presets', 'projects', 'templates'] as const

/** Reads a company's `.lore/config.json`, or nothing when the folder is not a company's. */
export async function readCompany(folder: string): Promise<CompanyConfig | undefined> {
  const path = join(folder, '.lore', 'config.json')

  if (!existsSync(path)) {
    return undefined
  }

  const config = JSON.parse(await readFile(path, 'utf8')) as Partial<CompanyConfig>

  return typeof config.company === 'string' && typeof config.lore === 'string'
    ? { lore: config.lore, company: config.company }
    : undefined
}

/**
 * Writes a company's repository into an empty folder, with Lore's layers at the installed version, and makes it a
 * Git repository. Its remote, and the first push, are the person's: no host is assumed.
 */
export async function initCompany({
  knowledge,
  target,
  name,
}: {
  knowledge: string
  target: string
  name: string
}): Promise<{ target: string; config: CompanyConfig }> {
  const company = name.trim()

  if (company === '') {
    throw new Error('A company needs a name.')
  }

  if (existsSync(target) && readdirSync(target).length > 0) {
    throw new Error(`${target} is not empty: a company's repository starts in an empty folder.`)
  }

  const lore = join(target, '.lore')
  const config: CompanyConfig = { lore: cliVersion(), company }

  await mkdir(lore, { recursive: true })
  await cp(knowledge, join(lore, 'lore'), { recursive: true })
  await writeFile(join(lore, 'config.json'), `${JSON.stringify(config, null, 2)}\n`)

  for (const folder of COMPANY_FOLDERS) {
    await mkdir(join(lore, folder), { recursive: true })
    await writeFile(join(lore, folder, 'README.md'), FOLDER_READMES[folder])
  }

  await writeSums(lore, 'company')
  await writeWorkflow(target, 'company')
  await writeFile(join(target, 'README.md'), readme(company))
  await writeFile(join(target, '.gitattributes'), GITATTRIBUTES)
  await run('git', ['init', '--quiet', '--initial-branch=main'], { cwd: target })

  return { target, config }
}

// LF in every checkout, as in Lore's own repository and the projects it generates: a Windows clone would otherwise
// hold the rules with CRLF, and a reader that goes line by line would see them differently there.
const GITATTRIBUTES = `# LF in every checkout, Windows included: Lore reads these rules line by line.
* text=auto eol=lf
`

// Each folder says what goes in it, which is also what keeps an empty one in Git.
const FOLDER_READMES: Record<(typeof COMPANY_FOLDERS)[number], string> = {
  company: `# The company's rules

The company's rules, on top of Lore's in \`../lore/\`, at the paths of Lore's layers but the base:

- \`defaults/<area>/<file>.md\`
- \`features/<feature>/<area>/<file>.md\`
- \`libs/<library>/<area>/<file>.md\`

A file with the name of one of Lore's takes its place in every project; a new name is a new rule. Lore's base is never
replaced. Each change comes with its decision, in \`../decisions/\`, in the same pull request.
`,
  decisions: `# Decisions

One file per decision, \`<YYYY-MM-DD>-<subject>.md\`: what was decided, the options weighed, why, who decided and when,
and the rules of \`../company/\` it changes. Its pull request is the discussion, and the merge the approval.
`,
  presets: `# Presets

Answers to \`lore new\`, one file per preset, \`<name>.json\`, with the fields of a project's \`.lore/config.json\`. A
preset may leave a field out, and \`lore new\` asks it.
`,
  projects: `# Projects

One file per project that follows these rules, \`<name>.json\`, holding its Git address:

\`\`\`json
{ "repository": "git@github.com:acme/billing.git" }
\`\`\`

What each project decided for itself is read from its own repository, never copied here.
`,
  templates: `# Templates

Files \`lore new\` and \`lore add\` lay on Lore's templates, one folder per template, under the names of Lore's
\`templates/\`: \`api\`, \`mobile\`, \`web-astro\`, \`web-next\`, \`web-vite\`, \`worker-lambda\`, \`worker-vps\`, and
\`workspace\`, the root of a project of several apps.

A file at the path of one of Lore's replaces it, as \`api/src/shared/logger.ts\`; a file at a new path is added, as
\`api/Dockerfile\`. They arrive before the features the project did not choose are cut, so a file may mark what
belongs to one with Lore's markers, \`// lore:staff\` to \`// lore:end-staff\`, in the files Lore cuts: \`src/\`, \`test/\`,
\`.env.example\`, \`README.md\`, \`app.config.ts\` and \`jest.config.js\`. \`lore check\` names a folder that is not one of
Lore's templates, a marker that names no feature or language, and a block left open.
`,
}

function readme(company: string): string {
  return `# ${company}'s technical rules

What every project of ${company} follows, kept with Lore. Everything Lore reads sits in \`.lore/\`; the rest of this
repository is the company's.

| Folder | Holds |
|---|---|
| \`.lore/lore/\` | Lore's rules, at the version in \`.lore/config.json\`. Nobody edits them: \`lore sync\` brings a new version |
| \`.lore/company/\` | The company's rules, which replace Lore's defaults and features, or add to them |
| \`.lore/decisions/\` | Why each of the company's rules is what it is |
| \`.lore/presets/\` | The company's answers to \`lore new\` |
| \`.lore/projects/\` | The projects that follow these rules |
| \`.lore/templates/\` | Files \`lore new\` lays on Lore's templates, which replace a file of Lore's or add one |

A rule changes by pull request, with its decision beside it.
`
}

/** Where Lore keeps its clones of companies: beside where it is installed, unless `LORE_COMPANIES` says otherwise. */
export function companiesHome(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string {
  if (env.LORE_COMPANIES) {
    return resolve(env.LORE_COMPANIES)
  }

  if (platform === 'win32') {
    return join(env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Lore', 'companies')
  }

  return join(env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'lore-companies')
}

/**
 * The folder a company's clone takes, named after its address so two companies never share one:
 * `git@github.com:acme/rules.git` and `https://github.com/acme/rules` both become `github.com/acme/rules`.
 */
export function companyFolder(home: string, address: string): string {
  const path = address
    .trim()
    .replace(/^[a-z+]+:\/\//i, '')
    .replace(/^[^@/]+@/, '')
    .replace(/^([^/:]+):(?!\d)/, '$1/')
    .replace(/\.git\/?$/, '')
    .split(/[/\\]+/)
    .map((part) => part.replace(/[^\w.-]/g, '-'))
    .filter((part) => part !== '' && part !== '.' && part !== '..')

  if (path.length === 0) {
    throw new Error(`"${address}" is not a Git address.`)
  }

  return join(home, ...path)
}

export type UsedCompany = CompanyConfig & { address: string; folder: string; revision: string }

/**
 * Clones a company's repository, or brings an existing clone up to its main branch, with the person's own `git` and
 * credentials, and makes it the company `lore new` draws from when none is named.
 */
export async function useCompany({
  address,
  home = companiesHome(),
}: {
  address: string
  home?: string
}): Promise<UsedCompany> {
  const { folder, config } = await cloned(address, home, 'strict')
  const revision = await head(folder)

  await mkdir(home, { recursive: true })
  await writeFile(join(home, 'default.json'), `${JSON.stringify({ address }, null, 2)}\n`)

  return { ...config, address, folder, revision }
}

/**
 * How a company's clone is brought up to its main branch. Strict, a failed fetch is an error; lenient, the clone stays
 * as it was, and the warning says which commit it holds; none, a clone already made is not fetched at all.
 */
export type Fetching = 'strict' | 'lenient' | 'none'

// The company's clone, made or brought up to its main branch as `fetching` says.
async function cloned(
  address: string,
  home: string,
  fetching: Fetching,
): Promise<{ folder: string; config: CompanyConfig; warning?: string }> {
  const folder = companyFolder(home, address)
  let warning: string | undefined

  if (existsSync(join(folder, '.git')) && fetching === 'none') {
    // As it is.
  } else if (existsSync(join(folder, '.git'))) {
    try {
      await run('git', ['fetch', '--quiet', 'origin'], { cwd: folder })
      await run('git', ['reset', '--quiet', '--hard', 'origin/HEAD'], { cwd: folder })
    } catch (error) {
      if (fetching === 'strict') throw error
      warning = `Could not fetch ${address}; its rules come from the clone Lore already had, at ${(await head(folder)).slice(0, 7)}.`
    }
  } else {
    await rm(folder, { recursive: true, force: true })
    await mkdir(join(folder, '..'), { recursive: true })
    await run('git', ['clone', '--quiet', address, folder])
  }

  const config = await readCompany(folder)

  if (config === undefined) {
    // A clone of something else is no use to keep: the next attempt clones afresh.
    await rm(folder, { recursive: true, force: true })
    throw new Error(
      `${address} is not a company's repository: its .lore/config.json names no company.`,
    )
  }

  return { folder, config, ...(warning === undefined ? {} : { warning }) }
}

async function head(folder: string): Promise<string> {
  return (await run('git', ['rev-parse', 'HEAD'], { cwd: folder })).stdout.trim()
}

/** A company's rules at one commit, where a project's `.lore/` is drawn from, until `release` puts them away. */
export type CompanyRules = {
  // The checkout: its `.lore/lore/` and `.lore/company/` are the project's sources, its `.lore/presets/` the presets,
  // and its `.lore/templates/` the files laid on Lore's templates.
  root: string
  lore: string
  company: string
  templates: string
  config: CompanyConfig
  revision: string
  warning?: string
  release: () => Promise<void>
}

/**
 * The company's rules for a project: at its main branch's last commit for a new one, fetched first, or at the commit
 * an existing project follows, checked out beside the clone so the clone itself never moves back.
 */
export async function companyAt({
  address,
  revision,
  home = companiesHome(),
  fetching = 'lenient',
}: {
  address: string
  revision?: string
  home?: string
  fetching?: Fetching
}): Promise<CompanyRules> {
  const { folder, config, warning } = await cloned(address, home, fetching)
  const rules = (root: string, at: string, release: () => Promise<void>, read = config) => ({
    root,
    lore: join(root, '.lore', 'lore'),
    company: join(root, '.lore', 'company'),
    templates: join(root, '.lore', 'templates'),
    config: read,
    revision: at,
    ...(warning === undefined ? {} : { warning }),
    release,
  })

  if (revision === undefined) {
    return rules(folder, await head(folder), async () => {})
  }

  try {
    await run('git', ['cat-file', '-e', `${revision}^{commit}`], { cwd: folder })
  } catch {
    throw new Error(`${address} has no commit ${revision}, the one this project follows.`)
  }

  const checkout = await mkdtemp(join(tmpdir(), 'lore-company-'))

  await run('git', ['worktree', 'add', '--quiet', '--detach', checkout, revision], { cwd: folder })

  const release = async () => {
    await run('git', ['worktree', 'remove', '--force', checkout], { cwd: folder }).catch(() => {})
    await rm(checkout, { recursive: true, force: true })
  }
  const read = await readCompany(checkout)

  if (read === undefined) {
    await release()
    throw new Error(`${address} at ${revision} is not a company's repository.`)
  }

  return rules(checkout, revision, release, read)
}

/** The names of a company's presets, from the files of its `.lore/presets/`. */
export async function presetsOf(root: string): Promise<string[]> {
  const folder = join(root, '.lore', 'presets')

  return existsSync(folder)
    ? (await readdir(folder))
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.slice(0, -'.json'.length))
        .sort()
    : []
}

/** A preset's answers, as written: `applyPreset` checks each field as it turns it into a flag. */
export async function readPreset(root: string, name: string): Promise<Record<string, unknown>> {
  const path = join(root, '.lore', 'presets', `${name}.json`)

  if (!/^[\w.-]+$/.test(name) || !existsSync(path)) {
    const known = await presetsOf(root)
    throw new Error(
      `The company has no preset "${name}". ${known.length > 0 ? `Its presets: ${known.join(', ')}.` : 'It has none.'}`,
    )
  }

  const preset = JSON.parse(await readFile(path, 'utf8')) as unknown

  if (typeof preset !== 'object' || preset === null || Array.isArray(preset)) {
    throw new Error(`The preset "${name}" is not a JSON object.`)
  }

  return preset as Record<string, unknown>
}

/** The address `lore company use` last set, if any. */
export async function defaultCompany(home: string = companiesHome()): Promise<string | undefined> {
  const path = join(home, 'default.json')

  if (!existsSync(path)) {
    return undefined
  }

  const { address } = JSON.parse(await readFile(path, 'utf8')) as { address?: unknown }

  return typeof address === 'string' ? address : undefined
}

/**
 * Refuses a company whose copy of Lore's rules is another version than the installed Lore's: a project's code comes
 * from this Lore's templates, so its rules must describe that code.
 */
export function refuseOtherVersion(company: CompanyRules): void {
  const running = cliVersion()

  if (company.config.lore !== running) {
    throw new CliError(
      'version_mismatch',
      `${company.config.company}'s rules hold Lore ${company.config.lore}'s, and this is Lore ${running}: a project's rules must describe the code it is generated with. Bring the company's .lore/lore/ to ${running}, or install Lore ${company.config.lore}.`,
    )
  }
}

/** What `lore new` ends by asking of a project of a company's: to be listed in the company's `.lore/projects/`. */
export function listingStep(company: string, project: string): string {
  return `once it has a Git address, add .lore/projects/${project}.json to ${company}'s rules by pull request: { "repository": "<its address>" }`
}

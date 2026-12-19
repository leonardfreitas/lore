import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { promisify } from 'node:util'
import { TEMPLATE_FOLDERS } from './apps.ts'
import { companiesHome, companyAt, companyFolder, type Fetching, readCompany } from './company.ts'
import { cutFeature, FEATURE_NAMES } from './features.ts'
import { LANGUAGES } from './languages.ts'
import { CliError } from './output.ts'
import { checkSums, type Finding, filesUnder, type Scope } from './sums.ts'

// `lore check` (plan.md, step 5, item 6): what a project, or a company's repository, holds against what Lore wrote,
// on a person's machine. The CI's half, which needs neither Lore nor the company, is `sums.ts`'s; this half reads the
// project's exceptions and fetches its company.

const run = promisify(execFile)

/** A rule of `.context/` that replaces one of `.lore/`, as `.lore/core/context.md` says it is written. */
export type Exception = { file: string; replaces: string; reason: string }

export type Checked = {
  scope: Scope
  passed: boolean
  findings: Finding[]
  exceptions: Exception[]
  company?: {
    name: string
    repository: string
    revision: string
    latest: string
    behind: number
    warning?: string
  }
}

// "Replaces .lore/defaults/api/errors.md: why", with the path in backticks or not.
const REPLACES = /Replaces\s+`?\.lore\/([^\s`:]+?)`?(?:\s*:\s*(.*))?$/

/** Every exception `.context/` makes to `.lore/`, read from its "Replaces .lore/<path>: <why>" lines. */
export function exceptionsOf(root: string): Exception[] {
  const context = join(root, '.context')

  return filesUnder(context)
    .filter((file) => file.endsWith('.md'))
    .flatMap((file) =>
      readFileSync(join(context, file), 'utf8')
        .split('\n')
        .map((line) => REPLACES.exec(line))
        .filter((match): match is RegExpExecArray => match?.[1] !== undefined)
        .map((match) => ({
          file: `.context/${file}`,
          replaces: `.lore/${match[1]}`,
          reason: (match[2] ?? '').trim(),
        })),
    )
}

function exceptionFindings(root: string, exceptions: Exception[]): Finding[] {
  return exceptions.flatMap(({ file, replaces, reason }): Finding[] => {
    const findings: Finding[] = []

    if (replaces.startsWith('.lore/base/')) {
      findings.push({
        level: 'warning',
        code: 'replaces_base',
        path: file,
        message: `${file} replaces ${replaces}, of the base, which no project replaces.`,
      })
    } else if (!existsSync(join(root, replaces))) {
      findings.push({
        level: 'warning',
        code: 'replaces_missing',
        path: file,
        message: `${file} replaces ${replaces}, which .lore/ no longer holds: name the file that took its place, or drop the exception.`,
      })
    }

    if (reason === '') {
      findings.push({
        level: 'warning',
        code: 'no_reason',
        path: file,
        message: `${file} replaces ${replaces} without saying why.`,
      })
    }

    return findings
  })
}

/** Two Git addresses of one repository: GitHub and its like do not tell case apart, and SSH and HTTPS reach it alike. */
export function sameAddress(a: string, b: string): boolean {
  try {
    return companyFolder('', a).toLowerCase() === companyFolder('', b).toLowerCase()
  } catch {
    return false
  }
}

/** The address a working copy was cloned from, or undefined without one. */
export async function originOf(root: string): Promise<string | undefined> {
  try {
    const { stdout } = await run('git', ['remote', 'get-url', 'origin'], { cwd: root })

    return stdout.trim() || undefined
  } catch {
    return undefined
  }
}

/** The projects a company's `.lore/projects/` lists, by file name, each with its Git address. */
export function listedProjects(companyRoot: string): { name: string; repository: string }[] {
  const folder = join(companyRoot, '.lore', 'projects')

  if (!existsSync(folder)) {
    return []
  }

  return readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => {
      try {
        const { repository } = JSON.parse(readFileSync(join(folder, file), 'utf8')) as {
          repository?: unknown
        }

        return typeof repository === 'string'
          ? [{ name: file.slice(0, -'.json'.length), repository }]
          : []
      } catch {
        return []
      }
    })
}

function listedAddresses(companyRoot: string): string[] {
  return listedProjects(companyRoot).map(({ repository }) => repository)
}

// Where the project stands against its company's main branch, fetched now, or as the clone has it when it cannot be.
async function companyFindings(
  root: string,
  link: { repository: string; revision: string },
  home: string,
  fetching: Fetching,
): Promise<{ findings: Finding[]; company?: NonNullable<Checked['company']> }> {
  let rules: Awaited<ReturnType<typeof companyAt>>

  try {
    rules = await companyAt({ address: link.repository, home, fetching })
  } catch (error) {
    return {
      findings: [
        {
          level: 'warning',
          code: 'company_unavailable',
          message: `Could not reach ${link.repository} to compare with: ${(error as Error).message.split('\n')[0]}`,
        },
      ],
    }
  }

  try {
    const findings: Finding[] = []
    let behind = 0

    try {
      const { stdout } = await run(
        'git',
        ['rev-list', '--count', `${link.revision}..${rules.revision}`],
        { cwd: rules.root },
      )
      behind = Number(stdout.trim())
    } catch {
      findings.push({
        level: 'warning',
        code: 'company_unavailable',
        message: `${link.repository} has no commit ${link.revision}, the one this project follows.`,
      })
    }

    if (behind > 0) {
      findings.push({
        level: 'warning',
        code: 'behind_company',
        message: `${rules.config.company}'s rules are ${behind} ${behind === 1 ? 'commit' : 'commits'} ahead of this project's: \`lore sync\` brings them.`,
      })
    }

    const origin = await originOf(root)
    const listed = listedAddresses(rules.root)
    const file = `.lore/projects/${basename(root)}.json`

    if (origin === undefined) {
      findings.push({
        level: 'warning',
        code: 'not_listed',
        message: `This project has no Git address yet: once it has one, add ${file} to ${rules.config.company}'s rules by pull request.`,
      })
    } else if (!listed.some((address) => sameAddress(address, origin))) {
      findings.push({
        level: 'warning',
        code: 'not_listed',
        message: `${rules.config.company}'s rules do not list this project: add ${file} by pull request, { "repository": "${origin}" }.`,
      })
    }

    return {
      findings,
      company: {
        name: rules.config.company,
        repository: link.repository,
        revision: link.revision,
        latest: rules.revision,
        behind,
        ...(rules.warning === undefined ? {} : { warning: rules.warning }),
      },
    }
  } finally {
    await rules.release()
  }
}

/**
 * Checks a project: its `.lore/` against its sums, its exceptions, and where it stands against its company, fetched
 * first unless `fetching` says otherwise (a list of projects fetches each company once).
 */
export async function checkProject({
  root,
  home = companiesHome(),
  fetching = 'lenient',
}: {
  root: string
  home?: string
  fetching?: Fetching
}): Promise<Checked> {
  const config = JSON.parse(readFileSync(join(root, '.lore', 'config.json'), 'utf8')) as {
    company?: { repository: string; revision: string }
  }
  const exceptions = exceptionsOf(root)
  const { findings: ofCompany, company } =
    config.company === undefined
      ? { findings: [], company: undefined }
      : await companyFindings(root, config.company, home, fetching)
  const findings = [
    ...checkSums(join(root, '.lore'), 'project'),
    ...exceptionFindings(root, exceptions),
    ...ofCompany,
  ]

  return {
    scope: 'project',
    passed: findings.every((finding) => finding.level !== 'error'),
    findings,
    exceptions,
    ...(company === undefined ? {} : { company }),
  }
}

// A marker opens, closes or ends a line, written as a comment of the file's kind: `// lore:staff`, `# lore:end-sms`.
const MARKER = /(?:\/\/|#|\{\/\*|<!--) lore:(?:end-)?([A-Za-z0-9-]+)/g

const MARKED: readonly string[] = [...FEATURE_NAMES, ...LANGUAGES]

/** What `.lore/templates/` of a company's repository holds that `lore new` cannot lay on Lore's templates. */
export function templateFindings(root: string): Finding[] {
  const folder = join(root, '.lore', 'templates')

  if (!existsSync(folder)) {
    return []
  }

  const findings: Finding[] = []

  const entries = readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue
    }

    if (!TEMPLATE_FOLDERS.includes(entry.name)) {
      findings.push({
        level: 'error',
        code: 'unknown_template',
        path: `.lore/templates/${entry.name}`,
        message: `.lore/templates/${entry.name} is not one of Lore's templates, so \`lore new\` never reads it: ${TEMPLATE_FOLDERS.join(', ')}.`,
      })
      continue
    }

    for (const file of filesUnder(folder, entry.name)) {
      const path = `.lore/templates/${file}`
      const bytes = readFileSync(join(folder, file))

      // A picture or a font holds no marker.
      if (bytes.includes(0)) {
        continue
      }

      const text = bytes.toString('utf8').replaceAll('\r\n', '\n')
      const names = new Set([...text.matchAll(MARKER)].map(([, name]) => name as string))

      for (const name of names) {
        if (!MARKED.includes(name)) {
          findings.push({
            level: 'error',
            code: 'unknown_marker',
            path,
            message: `${path} marks lore:${name}, which is neither a feature nor a language: ${MARKED.join(', ')}.`,
          })
          continue
        }

        try {
          cutFeature(text, name, true, path)
        } catch (error: unknown) {
          findings.push({
            level: 'error',
            code: 'open_marker',
            path,
            message: error instanceof Error ? `${error.message}.` : String(error),
          })
        }
      }
    }
  }

  return findings
}

/** Checks a company's repository: its copy of Lore's rules against its sums, and its templates. */
export function checkCompany(root: string): Checked {
  const findings = [...checkSums(join(root, '.lore'), 'company'), ...templateFindings(root)]

  return {
    scope: 'company',
    passed: findings.every((finding) => finding.level !== 'error'),
    findings,
    exceptions: [],
  }
}

const TEMPLATE_CODES: Finding['code'][] = ['unknown_template', 'unknown_marker', 'open_marker']

/** What a person reads: the errors, then the warnings, then the exceptions the project makes. */
export function checkText(checked: Checked): string {
  const lines: string[] = []
  const errors = checked.findings.filter(
    (finding) => finding.level === 'error' && !TEMPLATE_CODES.includes(finding.code),
  )
  const templates = checked.findings.filter((finding) => TEMPLATE_CODES.includes(finding.code))
  const warnings = checked.findings.filter((finding) => finding.level === 'warning')

  if (templates.length > 0) {
    lines.push(
      "Not laid on Lore's templates:",
      ...templates.map((finding) => `  ✗ ${finding.message}`),
      '',
    )
  }

  if (errors.length > 0) {
    lines.push('Edited by hand:', ...errors.map((finding) => `  ✗ ${finding.message}`))
    lines.push(
      checked.scope === 'company'
        ? "  Bring them back with `git checkout -- .lore/lore`: the company's own rules go in .lore/company/."
        : "  Bring them back with `git checkout -- .lore`: this project's own rules go in .context/, as .lore/core/context.md says.",
      '',
    )
  }

  if (warnings.length > 0) {
    lines.push('To look at:', ...warnings.map((finding) => `  ! ${finding.message}`), '')
  }

  if (checked.company?.warning !== undefined) {
    lines.push(checked.company.warning, '')
  }

  if (checked.exceptions.length > 0) {
    lines.push(
      "Exceptions this project makes to Lore's rules and its company's:",
      ...checked.exceptions.map(
        ({ file, replaces, reason }) =>
          `  ${replaces}, in ${file}${reason === '' ? '' : `: ${reason}`}`,
      ),
      '',
    )
  }

  lines.push(
    checked.passed
      ? `${checked.scope === 'company' ? '.lore/lore/' : '.lore/'} is as Lore wrote it.`
      : 'The check failed.',
  )

  return lines.join('\n')
}

/** A project a company lists, as `lore company projects` found it: checked, or why it could not be. */
export type ListedProject = { name: string; repository: string } & (
  | { checked: Checked }
  | { problem: string }
)

/** An exception several of a company's projects make: what it replaces, and which projects replace it. */
export type Repeated = { replaces: string; projects: string[] }

export type CompanyProjects = { company: string; projects: ListedProject[]; repeated: Repeated[] }

/**
 * `lore company projects` (plan.md, step 5, "Lore Desktop removed"): every project a company's repository lists, each
 * cloned shallowly with the person's own `git`, so a private one needs no token, and checked. Each company the
 * projects follow is fetched once, before the first of its projects.
 */
export async function checkCompanyProjects({
  root,
  home = companiesHome(),
}: {
  root: string
  home?: string
}): Promise<CompanyProjects> {
  const company = await readCompany(root)

  if (company === undefined) {
    throw new CliError(
      'not_company',
      `${root} is not a company's repository: its .lore/config.json names no company.`,
    )
  }

  const scratch = await mkdtemp(join(tmpdir(), 'lore-projects-'))
  const fetched = new Set<string>()
  const projects: ListedProject[] = []

  try {
    for (const { name, repository } of listedProjects(root)) {
      const clone = join(scratch, name)

      try {
        await run('git', ['clone', '--quiet', '--depth', '1', repository, clone])
      } catch (error) {
        projects.push({
          name,
          repository,
          problem: `It could not be cloned: ${(error as Error).message.trim().split('\n').at(-1)}`,
        })
        continue
      }

      const config = join(clone, '.lore', 'config.json')

      if (!existsSync(config)) {
        projects.push({ name, repository, problem: 'It holds no .lore/config.json.' })
        continue
      }

      const follows = (
        JSON.parse(readFileSync(config, 'utf8')) as { company?: { repository?: string } }
      ).company?.repository
      const fetching: Fetching = follows === undefined || fetched.has(follows) ? 'none' : 'lenient'

      if (follows !== undefined) {
        fetched.add(follows)
      }

      projects.push({
        name,
        repository,
        checked: await checkProject({ root: clone, home, fetching }),
      })
    }
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }

  const byRule = new Map<string, string[]>()

  for (const project of projects) {
    if (!('checked' in project)) continue

    for (const replaces of new Set(project.checked.exceptions.map((each) => each.replaces))) {
      byRule.set(replaces, [...(byRule.get(replaces) ?? []), project.name])
    }
  }

  const repeated = [...byRule]
    .filter(([, names]) => names.length > 1)
    .map(([replaces, names]) => ({ replaces, projects: names }))
    .sort((a, b) => b.projects.length - a.projects.length || (a.replaces < b.replaces ? -1 : 1))

  return { company: company.company, projects, repeated }
}

/** What a person reads: each project in a line, then the exceptions several make. */
export function companyProjectsText({ company, projects, repeated }: CompanyProjects): string {
  if (projects.length === 0) {
    return `${company}'s .lore/projects/ lists no project yet.`
  }

  const width = Math.max(...projects.map(({ name }) => name.length))
  const lines = [`${company}'s projects:`]

  for (const project of projects) {
    const said: string[] = []

    if ('problem' in project) {
      said.push(project.problem)
    } else {
      const { checked } = project
      const edited = checked.findings.filter((finding) => finding.level === 'error').length
      const behind = checked.company?.behind ?? 0

      if (edited > 0)
        said.push(`${edited} ${edited === 1 ? 'file' : 'files'} of .lore/ edited by hand`)
      if (checked.company === undefined) said.push(`follows no company`)
      else if (behind > 0) said.push(`${behind} ${behind === 1 ? 'commit' : 'commits'} behind`)
      if (checked.exceptions.length > 0) {
        said.push(
          `${checked.exceptions.length} ${checked.exceptions.length === 1 ? 'exception' : 'exceptions'}`,
        )
      }
      if (said.length === 0) said.push('up to date')
    }

    lines.push(`  ${project.name.padEnd(width)}  ${said.join(', ')}`)
  }

  if (repeated.length > 0) {
    lines.push(
      '',
      'Exceptions several projects make, which say a rule may be wrong:',
      ...repeated.map(
        ({ replaces, projects: names }) =>
          `  ${replaces}, in ${names.length} projects: ${names.join(', ')}`,
      ),
    )
  }

  return lines.join('\n')
}

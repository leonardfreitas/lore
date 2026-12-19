import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// What Lore wrote in `.lore/`, and how a project's CI tells a file edited by hand (plan.md, step 5, item 6). The files
// of `.lore/` are Lore's and its company's, and nobody edits them. Lore writes `.lore/SHA256SUMS` with them, in the
// format `sha256sum` reads, so a project's CI checks them with a standard tool, needing neither Lore nor access to the
// company, whose repository is private.

/** The file, in `.lore/`, that lists what Lore wrote there and the SHA-256 of each. */
export const SUMS = 'SHA256SUMS'

/** A project's `.lore/`, or a company's, where only `.lore/lore/` is Lore's. */
export type Scope = 'project' | 'company'

// The last sync's report is rewritten by each sync and read by people, so it is not one of the rules; and a project
// adds a language to `config.json` itself (`features/languages/core/languages.md`).
function isCovered(path: string, scope: Scope): boolean {
  if (scope === 'company') {
    return path.startsWith('lore/')
  }

  return path !== SUMS && path !== 'config.json' && !path.startsWith('sync/')
}

/** Every file under a folder, as paths with forward slashes relative to it, in byte order, as `sort` gives them. */
export function filesUnder(folder: string, prefix = ''): string[] {
  if (!existsSync(join(folder, prefix))) {
    return []
  }

  return readdirSync(join(folder, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const path = prefix === '' ? entry.name : `${prefix}/${entry.name}`

      return entry.isDirectory() ? filesUnder(folder, path) : [path]
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

// Line endings are counted as LF, as Git stores them: a Windows checkout with CRLF is the same file.
function hashOf(path: string): string {
  const text = readFileSync(path).toString('latin1').replaceAll('\r\n', '\n')

  return createHash('sha256').update(Buffer.from(text, 'latin1')).digest('hex')
}

function covered(lore: string, scope: Scope): string[] {
  return filesUnder(lore, scope === 'company' ? 'lore' : '').filter((path) =>
    isCovered(path, scope),
  )
}

function sumsText(entries: Map<string, string>): string {
  return [...entries.keys()]
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((path) => `${entries.get(path)}  ${path}\n`)
    .join('')
}

/** Writes `.lore/SHA256SUMS` afresh, over every file Lore wrote in `.lore/`. */
export async function writeSums(lore: string, scope: Scope): Promise<void> {
  const entries = new Map(covered(lore, scope).map((path) => [path, hashOf(join(lore, path))]))

  await writeFile(join(lore, SUMS), sumsText(entries))
}

/**
 * Brings `.lore/SHA256SUMS` up to date for the files Lore just wrote, and only those: a file the team edited keeps
 * the sum Lore wrote, so the edit still shows. A project with no sums yet gets them from its next sync instead, since
 * writing them now would take its edits for Lore's.
 */
export async function updateSums(lore: string, written: string[]): Promise<void> {
  const path = join(lore, SUMS)

  if (!existsSync(path)) {
    return
  }

  const { entries } = parseSums(await readFile(path, 'utf8'))

  for (const file of written) {
    if (existsSync(join(lore, file))) {
      entries.set(file, hashOf(join(lore, file)))
    } else {
      entries.delete(file)
    }
  }

  await writeFile(path, sumsText(entries))
}

function parseSums(text: string): { entries: Map<string, string>; malformed: number } {
  const entries = new Map<string, string>()
  let malformed = 0

  for (const line of text.split('\n').filter((line) => line !== '')) {
    const match = /^([0-9a-f]{64}) [ *](.+)$/.exec(line)

    if (match?.[1] === undefined || match[2] === undefined) {
      malformed += 1
    } else {
      entries.set(match[2], match[1])
    }
  }

  return { entries, malformed }
}

// The CI's half: `sha256sum` checks every file it lists, and `comm` names a file it does not list.
const WORKFLOWS: Record<Scope, string> = {
  project: `name: Lore

# The files of .lore/ are Lore's and the company's, and nobody edits them: a rule of this project's own goes in
# .context/, as .lore/core/context.md says. This fails when one was edited, added or removed by hand, against the
# SHA256SUMS Lore writes beside them. \`lore check\` says the same on a person's machine, and what needs the company.
on:
  pull_request:

jobs:
  lore:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - name: Check that .lore/ is as Lore wrote it
        working-directory: .lore
        run: |
          sha256sum --check --quiet --strict SHA256SUMS
          cut -c 67- SHA256SUMS | LC_ALL=C sort > "$RUNNER_TEMP/listed"
          find . -type f ! -path ./SHA256SUMS ! -path ./config.json ! -path './sync/*' | sed 's|^\\./||' | LC_ALL=C sort > "$RUNNER_TEMP/found"
          added=$(LC_ALL=C comm -13 "$RUNNER_TEMP/listed" "$RUNNER_TEMP/found")
          if [ -n "$added" ]; then
            printf 'Not written by Lore, in .lore/:\\n%s\\n' "$added"
            exit 1
          fi
`,
  company: `name: Lore

# .lore/lore/ is Lore's copy of its rules, and nobody edits it: the company's own rules go in .lore/company/. The first
# job fails when a file of it was edited, added or removed by hand, against the SHA256SUMS Lore writes beside it.
# \`lore sync\` brings a new version of it. The second runs Lore, at the version .lore/config.json names, from npm:
# \`lore check\` reads the company's templates, and \`lore company verify\` generates each preset, or without presets
# each template the company changes, and verifies it as Lore's own CI does, so a change that breaks a project fails here.
on:
  pull_request:

jobs:
  lore:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - name: Check that .lore/lore/ is as Lore wrote it
        working-directory: .lore
        run: |
          sha256sum --check --quiet --strict SHA256SUMS
          cut -c 67- SHA256SUMS | LC_ALL=C sort > "$RUNNER_TEMP/listed"
          find lore -type f | LC_ALL=C sort > "$RUNNER_TEMP/found"
          added=$(LC_ALL=C comm -13 "$RUNNER_TEMP/listed" "$RUNNER_TEMP/found")
          if [ -n "$added" ]; then
            printf 'Not written by Lore, in .lore/:\\n%s\\n' "$added"
            exit 1
          fi

  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 90
    steps:
      - uses: actions/checkout@v7
      - uses: pnpm/action-setup@v6
        with:
          version: 12
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - name: Install Lore at the company's version
        run: npm install --global "@leonardfreitas/lore@$(node -p "require('./.lore/config.json').lore")"
      - name: lore check
        run: lore check
      - name: lore company verify
        run: lore company verify
`,
}

export const WORKFLOW_PATH = '.github/workflows/lore.yml'

/** Writes the CI's check, `.github/workflows/lore.yml`. With `onlyIfMissing`, one already there is left alone. */
export async function writeWorkflow(
  root: string,
  scope: Scope,
  { onlyIfMissing = false }: { onlyIfMissing?: boolean } = {},
): Promise<void> {
  const path = join(root, WORKFLOW_PATH)

  if (onlyIfMissing && existsSync(path)) {
    return
  }

  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, WORKFLOWS[scope])
}

/**
 * An error fails the check; a warning is told and does not. A file of Lore's edited by hand is an error, and so is a
 * company's template `lore new` could not lay on Lore's.
 */
export type Finding = {
  level: 'error' | 'warning'
  code:
    | 'edited'
    | 'added'
    | 'removed'
    | 'no_sums'
    | 'replaces_base'
    | 'replaces_missing'
    | 'no_reason'
    | 'behind_company'
    | 'not_listed'
    | 'company_unavailable'
    | 'unknown_template'
    | 'unknown_marker'
    | 'open_marker'
  message: string
  path?: string
}

/** The files of `.lore/` that are not what Lore wrote, against `.lore/SHA256SUMS`. */
export function checkSums(lore: string, scope: Scope): Finding[] {
  const path = join(lore, SUMS)

  if (!existsSync(path)) {
    return [
      {
        level: 'warning',
        code: 'no_sums',
        message: `.lore/${SUMS} is missing, so a file edited by hand cannot be told apart: \`lore sync\` writes it.`,
      },
    ]
  }

  const { entries, malformed } = parseSums(readFileSync(path, 'utf8'))
  const findings: Finding[] = []

  if (malformed > 0) {
    findings.push({
      level: 'error',
      code: 'edited',
      path: `.lore/${SUMS}`,
      message: `.lore/${SUMS} was edited by hand: ${malformed} of its lines are not a sum.`,
    })
  }

  for (const [file, hash] of entries) {
    const at = join(lore, file)

    if (!existsSync(at)) {
      findings.push({
        level: 'error',
        code: 'removed',
        path: `.lore/${file}`,
        message: `.lore/${file} was removed.`,
      })
    } else if (hashOf(at) !== hash) {
      findings.push({
        level: 'error',
        code: 'edited',
        path: `.lore/${file}`,
        message: `.lore/${file} was edited by hand.`,
      })
    }
  }

  for (const file of covered(lore, scope).filter((file) => !entries.has(file))) {
    findings.push({
      level: 'error',
      code: 'added',
      path: `.lore/${file}`,
      message: `.lore/${file} was not written by Lore.`,
    })
  }

  return findings
}

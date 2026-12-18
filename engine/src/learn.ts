import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { projectNameOf } from './init.ts'
import { CliError } from './output.ts'
import { loreClone } from './root.ts'

// `lore learn` hands Lore's assistant what projects decided for themselves in `.context/`, to propose which rules
// are general enough for the knowledge base. The assistant judges, in a session in Lore's clone; the projects are
// only read. The engine finds what changed since each project's last `learn`, and records what it read.

/** The record, at the root of Lore's clone: each project's name, and the commit of it the last `learn` read. */
export const RECORD = 'learned.json'

// Git's empty tree: the diff from it is every file, which is what a project's first `learn` reads.
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

export type Lesson = {
  name: string
  path: string
  // The commit the last `learn` read; null the first time.
  from: string | null
  to: string
}

export type Learned = {
  // The projects whose .context/ changed since their last `learn`; the others are left out.
  lessons: Lesson[]
  warnings: string[]
  // The record's path, written only when there is something to learn.
  record: string
  clone: string
  prompt?: string
}

function git(cwd: string, args: string[]) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' })
}

function readRecord(path: string): Record<string, string> {
  if (!existsSync(path)) {
    return {}
  }

  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>
  } catch {
    throw new CliError('invalid_input', `${path} is not valid JSON.`)
  }
}

/**
 * `skipUnreadable` turns a project that cannot be read into a warning, and reads the others: the Desktop learns from
 * every project in its list, where one folder without Git should not hold the rest back. The CLI is given its paths,
 * so it refuses instead.
 */
export function learn({
  paths,
  skipUnreadable = false,
}: {
  paths: string[]
  skipUnreadable?: boolean
}): Learned {
  const clone = loreClone()

  // The record and the session it hands over both live in Lore's clone, which the npm package alone does not bring.
  if (clone === undefined) {
    throw new CliError(
      'needs_clone',
      "`lore learn` records what it read in Lore's clone, and this Lore has none: run it from a clone of https://github.com/leonardfreitas/lore, or install Lore through its installer.",
    )
  }

  const record = join(clone, RECORD)
  const recorded = readRecord(record)
  const warnings: string[] = []
  const lessons: Lesson[] = []
  const named = new Map<string, string>()

  for (const given of paths) {
    const path = resolve(given)

    try {
      const lesson = read(path, recorded, named, warnings)

      if (lesson !== undefined) {
        lessons.push(lesson)
      }
    } catch (problem) {
      if (!skipUnreadable || !(problem instanceof CliError)) {
        throw problem
      }

      warnings.push(`Skipped ${path}: ${problem.message}`)
    }
  }

  if (lessons.length === 0) {
    return { lessons, warnings, record, clone }
  }

  const advanced = {
    ...recorded,
    ...Object.fromEntries(lessons.map((lesson) => [lesson.name, lesson.to])),
  }
  // Sorted, so the pull request's diff shows only the projects that moved.
  const sorted = Object.fromEntries(Object.entries(advanced).sort(([a], [b]) => a.localeCompare(b)))

  writeFileSync(record, `${JSON.stringify(sorted, null, 2)}\n`)

  return { lessons, warnings, record, clone, prompt: learnPrompt(clone, lessons) }
}

// One project: what its .context/ changed since the recorded commit, or nothing when it did not change.
function read(
  path: string,
  recorded: Record<string, string>,
  named: Map<string, string>,
  warnings: string[],
): Lesson | undefined {
  if (!existsSync(join(path, '.lore', 'config.json'))) {
    throw new CliError(
      'invalid_input',
      `${path} is not a Lore project: it has no .lore/config.json.`,
    )
  }

  const name = projectNameOf(path)
  const other = named.get(name)

  if (other !== undefined && other !== path) {
    throw new CliError(
      'invalid_input',
      `${other} and ${path} are both named ${name}, and ${RECORD} keeps one line per name. Learn from one at a time.`,
    )
  }

  const head = git(path, ['rev-parse', '--verify', 'HEAD^{commit}'])

  if (head.status !== 0) {
    throw new CliError(
      'not_git',
      `${path} is not a Git repository with a commit. \`lore learn\` reads what its .context/ changed between commits, so it needs one.`,
    )
  }

  named.set(name, path)

  const to = head.stdout.trim()
  let from = recorded[name] ?? null

  if (from !== null && git(path, ['cat-file', '-e', `${from}^{commit}`]).status !== 0) {
    warnings.push(
      `${name}: ${from}, the commit its last \`lore learn\` read, is no longer in its history, so every rule in its .context/ is read again.`,
    )
    from = null
  }

  // Exit 1 means a difference, 0 none.
  const diff = git(path, ['diff', '--quiet', from ?? EMPTY_TREE, to, '--', '.context/'])

  if (diff.status === 0) {
    return undefined
  }

  if (diff.status !== 1) {
    throw new CliError('failed', `Git could not compare ${path}'s .context/: ${diff.stderr.trim()}`)
  }

  return { name, path, from, to }
}

// The prompt that starts Lore's assistant on what the projects decided, in a session opened in Lore's clone.
export function learnPrompt(clone: string, lessons: Lesson[]): string {
  const count = lessons.length === 1 ? 'one project' : `${lessons.length} projects`
  const changes = lessons
    .map(
      (lesson) =>
        `- ${lesson.name}: \`git -C "${lesson.path}" diff ${lesson.from ?? EMPTY_TREE} ${lesson.to} -- .context/\`${lesson.from === null ? ', its first `lore learn`, so every rule' : ''}`,
    )
    .join('\n')

  return `Lore is learning from ${count}. This session is in Lore's clone, ${clone}: read CLAUDE.md, docs/document-template.md and docs/maintaining-templates.md before you start. The projects are only read; change nothing in them.

What each project decided since its last \`lore learn\`:
${changes}

1. For each new or changed rule, judge whether it holds for every project of its kind or only for that one: its domain, its client, a choice of its team. Propose only the general ones, one line each, saying which project each comes from. The same rule in more than one project is the best evidence. Skip what .lore-templates/ already says.
2. For each, propose where it goes: the document that already covers its subject, in its area, or a new one when none does. Never a new area: if a rule needs one, say so, and it waits for a decision of its own.
3. Show apart a rule that contradicts one of Lore's (its Rationale names the file it replaces): which of Lore's rules it replaces, why, and whether the templates change with it, when it describes code they generate or something docs/stack.md locks.
4. Write only what I confirm, one decision at a time. Add what changed to docs/upgrading.md, in the next version's section.
5. ${RECORD} already records what was read. Create a task/ branch off main, commit with explicit paths, ${RECORD} included even if nothing is promoted, and open the pull request for me to merge.

Answer in the language I usually write to you in, whatever this prompt's.`
}

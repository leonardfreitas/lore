// Proposing a decision in a company's repository (plan.md, step 5, item 7): its file, on a branch of its own, and the
// prompt that has an assistant bring the company's rules in line with it. Pushing and the pull request are the person's.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { commitAll, own, refuseUnfit, startBranch } from './branch.ts'
import { readCompany } from './company.ts'
import { CliError } from './output.ts'

/** What a person decides: a title, what holds from now on, the options weighed, why, and the rules it changes. */
export type Proposal = {
  title: string
  decided: string
  options: string
  why: string
  /** Paths under `.lore/company/`, as `defaults/api/pagination.md`; none, and the assistant names them. */
  rules: string[]
}

export type Proposed = { branch: string; file: string; prompt: string }

/** A title as a file name: lowercase words joined by dashes, without accents. */
export function subjectOf(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
}

// A rule of the company's sits at the path of one of Lore's layers but the base.
const RULE = /^(defaults|features|libs)\/([a-z0-9._-]+\/)+[a-z0-9._-]+\.md$/

/** The rules a decision changes, as paths under `.lore/company/`; one that is not such a path is refused. */
export function rulesOf(lines: string[]): string[] {
  const rules = lines
    .map((line) => line.trim().replace(/^\.lore\/company\//, ''))
    .filter((line) => line !== '')

  for (const rule of rules) {
    if (!RULE.test(rule) || rule.split('/').includes('..')) {
      throw new CliError(
        'invalid_input',
        `${rule} is not a rule of the company's: it sits under .lore/company/, in defaults/, features/ or libs/, and ends in .md. The base is Lore's alone.`,
      )
    }
  }

  return [...new Set(rules)]
}

function decisionText(proposal: Proposal, rules: string[], who: string, date: string): string {
  const section = (title: string, text: string) => `## ${title}\n\n${text.trim()}\n`

  return [
    `# ${proposal.title.trim()}\n`,
    `Proposed by ${who} on ${date}. Its pull request is the discussion, and its merge the approval.\n`,
    section('What was decided', proposal.decided),
    section('Options weighed', proposal.options),
    section('Why', proposal.why),
    section(
      'The rules it changes',
      rules.length === 0
        ? '_Named in the same pull request._'
        : rules.map((rule) => `- \`.lore/company/${rule}\``).join('\n'),
    ),
  ].join('\n')
}

/** What the assistant is asked, in the company's repository, on the decision's branch. */
export function decisionPrompt(
  company: string,
  branch: string,
  file: string,
  rules: string[],
): string {
  const which =
    rules.length === 0
      ? `Choose the rules it changes, under .lore/company/, and list them in the decision's last section, replacing the line there.`
      : `It changes ${rules.map((rule) => `.lore/company/${rule}`).join(', ')}.`

  return `A decision of ${company}'s is proposed in this repository, on the branch ${branch}: ${file}. Read it first.

Then bring ${company}'s rules in line with it, on the same branch, and its templates when it changes the code a project starts with. ${which}

1. A rule says what holds from now on, in the shape of Lore's documents in .lore/lore/. The reasons stay in the decision.
2. A file at the path of one of Lore's, as .lore/company/defaults/api/pagination.md for .lore/lore/defaults/api/pagination.md, replaces it in every project: start from Lore's text, and change only what was decided.
3. A file of .lore/templates/<template>/ at the path of one of Lore's templates replaces it in every new project, and one at a new path is added; .lore/templates/README.md says how a feature's part is marked.
4. Never edit .lore/lore/, which is Lore's, nor the base, which no company replaces.
5. Commit on ${branch}. I push it and open the pull request myself.`
}

/**
 * Writes a decision into a company's repository, `.lore/decisions/<date>-<subject>.md`, as one commit on
 * `lore/decision-<date>-<subject>`, made as the person: the repository must be clean, and the branch new.
 */
export async function proposeDecision({
  root,
  proposal,
  today = new Date(),
}: {
  root: string
  proposal: Proposal
  today?: Date
}): Promise<Proposed> {
  const company = await readCompany(root)

  if (company === undefined) {
    throw new CliError(
      'not_company',
      `${root} is not a company's repository: its .lore/config.json names no company.`,
    )
  }

  for (const [field, value] of Object.entries({
    title: proposal.title,
    decided: proposal.decided,
    why: proposal.why,
  })) {
    if (value.trim() === '') throw new CliError('invalid_input', `A decision needs ${field}.`)
  }

  const subject = subjectOf(proposal.title)

  if (subject === '') {
    throw new CliError('invalid_input', 'The title needs a letter or a digit to name its file.')
  }

  const rules = rulesOf(proposal.rules)
  // The person's own day, as the date they would write by hand.
  const date = today.toLocaleDateString('en-CA')
  const file = `.lore/decisions/${date}-${subject}.md`
  const branch = `lore/decision-${date}-${subject}`

  refuseUnfit(root, branch, {
    command: 'Proposing a decision',
    noun: 'the decision',
    earlier: 'an earlier proposal',
  })

  if (existsSync(join(root, file))) {
    throw new CliError(
      'decision_exists',
      `${file} already exists. Give the decision another title.`,
    )
  }

  const who = own(['config', 'user.name'], root).trim()

  startBranch(root, branch)
  await mkdir(join(root, '.lore', 'decisions'), { recursive: true })
  await writeFile(join(root, file), decisionText(proposal, rules, who, date))
  commitAll(root, `Propose: ${proposal.title.trim()}`)

  return { branch, file, prompt: decisionPrompt(company.company, branch, file, rules) }
}

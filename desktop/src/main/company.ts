// The company's screen: the default company read from the clone Lore keeps, and a decision proposed in the person's
// own working copy, since Lore's clone is reset to the main branch each time it is fetched. No Electron here.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { originOf, sameAddress } from '../../../engine/src/check.ts'
import { companyAt, defaultCompany, readCompany } from '../../../engine/src/company.ts'
import { proposeDecision } from '../../../engine/src/decide.ts'
import type {
  CompanyDecision,
  CompanyOverview,
  CompanyRule,
  ListedProject,
  Proposal,
  ProposeResult,
} from '../shared/ipc.ts'
import { presetsIn } from './create.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

// Each of the company's folders opens with a README saying what goes in it, which is no rule or decision.
const README = 'README.md'

function titleOf(file: string, fallback: string): string {
  const heading = readFileSync(file, 'utf8')
    .split('\n')
    .find((line) => line.startsWith('# '))

  return heading?.slice(2).trim() || fallback
}

function markdownUnder(folder: string): string[] {
  if (!existsSync(folder)) return []

  return (readdirSync(folder, { recursive: true }) as string[])
    .map((path) => path.split(sep).join('/'))
    .filter((path) => path.endsWith('.md') && path !== README)
    .sort()
}

/** The company's rules, each marked when it takes the place of Lore's file at its path. */
export function rulesOf(root: string): CompanyRule[] {
  const lore = join(root, '.lore')

  return markdownUnder(join(lore, 'company')).map((path) => ({
    path,
    title: titleOf(join(lore, 'company', path), path),
    replaces: existsSync(join(lore, 'lore', path)),
  }))
}

/** The company's decisions, the latest first. */
export function decisionsOf(root: string): CompanyDecision[] {
  const folder = join(root, '.lore', 'decisions')

  return markdownUnder(folder)
    .filter((file) => !file.includes('/'))
    .reverse()
    .map((file) => ({
      file,
      title: titleOf(join(folder, file), file),
      date: /^\d{4}-\d{2}-\d{2}/.exec(file)?.[0] ?? '',
    }))
}

/** The projects the company lists, each matched by its address to one in the Desktop's list. */
export async function listedProjects(root: string, projects: Projects): Promise<ListedProject[]> {
  const folder = join(root, '.lore', 'projects')

  if (!existsSync(folder)) return []

  const local = await Promise.all(
    projects
      .list()
      .filter((project) => project.found)
      .map(async (project) => ({ path: project.path, origin: await originOf(project.path) })),
  )

  return readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => {
      try {
        const { repository } = JSON.parse(readFileSync(join(folder, file), 'utf8')) as {
          repository?: unknown
        }
        if (typeof repository !== 'string') return []

        const here = local.find(
          (one) => one.origin !== undefined && sameAddress(one.origin, repository),
        )
        return [
          {
            name: file.slice(0, -'.json'.length),
            repository,
            ...(here === undefined ? {} : { path: here.path }),
          },
        ]
      } catch {
        return []
      }
    })
}

/** Why a folder cannot be the working copy of the company at `address`; undefined when it can. */
export async function copyProblem(folder: string, address: string): Promise<string | undefined> {
  if ((await readCompany(folder)) === undefined) {
    return `${folder} is not a company's repository: its .lore/config.json names no company.`
  }

  const origin = await originOf(folder)

  if (origin === undefined || !sameAddress(origin, address)) {
    return `${folder} is not a clone of ${address}: its origin is ${origin ?? 'not set'}.`
  }

  return undefined
}

/**
 * The default company, fetched now, or the clone Lore already had when the fetch fails. `copies` are the working
 * copies the person chose, by address; one that is no longer the company's is left out.
 */
export async function companyOverview(
  projects: Projects,
  copies: Record<string, string>,
  home?: string,
): Promise<CompanyOverview> {
  const address = await defaultCompany(home)

  if (address === undefined) return { state: 'none' }

  try {
    const company = await companyAt({ address, home })
    const root = company.root
    const { presets, refused } = await presetsIn(root)
    const copy = copies[address]

    return {
      state: 'ready',
      name: company.config.company,
      address,
      revision: company.revision,
      root,
      warnings: [...(company.warning === undefined ? [] : [company.warning]), ...refused],
      rules: rulesOf(root),
      decisions: decisionsOf(root),
      projects: await listedProjects(root, projects),
      presets,
      ...(copy !== undefined && (await copyProblem(copy, address)) === undefined ? { copy } : {}),
    }
  } catch (problem) {
    return { state: 'failed', message: (problem as Error).message }
  }
}

/** Proposes a decision in the working copy: one commit on a branch of its own, and the assistant's prompt. */
export async function propose(copy: string, proposal: Proposal): Promise<ProposeResult> {
  try {
    return { ok: true, ...(await proposeDecision({ root: copy, proposal })) }
  } catch (problem) {
    return failure('decide', problem)
  }
}

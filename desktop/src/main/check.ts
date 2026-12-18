// `lore check` for the Desktop: one project, or every project of the list, through the engine. Read only.
import { checkProject } from '../../../engine/src/check.ts'
import { companyAt } from '../../../engine/src/company.ts'
import type { CheckResult } from '../shared/ipc.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

/** `lore check` in one project, its company fetched first, or read from the clone when it cannot be. */
export async function checkOne(path: string, home?: string): Promise<CheckResult> {
  try {
    return { ok: true, checked: await checkProject({ root: path, home }) }
  } catch (problem) {
    return failure('check', problem)
  }
}

/**
 * `lore check` in every project of the list that is found. Each company is fetched once, before its projects, which
 * then compare with the clone as it is: their clone is shared.
 */
export async function checkAll(
  projects: Projects,
  home?: string,
): Promise<Record<string, CheckResult>> {
  const found = projects.list().filter((project) => project.found)
  const companies = new Set(
    found.flatMap((project) =>
      project.config?.company === undefined ? [] : [project.config.company.repository],
    ),
  )

  for (const address of companies) {
    // A company that cannot be fetched is said so by each of its projects' checks.
    await companyAt({ address, home, fetching: 'lenient' })
      .then((rules) => rules.release())
      .catch(() => {})
  }

  const results: Record<string, CheckResult> = {}

  for (const project of found) {
    try {
      results[project.path] = {
        ok: true,
        checked: await checkProject({ root: project.path, home, fetching: 'none' }),
      }
    } catch (problem) {
      results[project.path] = failure('check', problem)
    }
  }

  return results
}

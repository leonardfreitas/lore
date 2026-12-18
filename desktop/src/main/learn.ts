// Learning from every project in the list: the engine finds what changed and records it; the Desktop shows the prompt.
import { learn } from '../../../engine/src/learn.ts'
import type { LearnResult } from '../shared/ipc.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

/**
 * `lore learn` over the projects in the list whose folder is still there. One that cannot be read, without Git or
 * sharing another's name, is skipped with a warning rather than holding the others back.
 */
export function learnFromProjects(projects: Projects): LearnResult {
  try {
    const paths = projects
      .list()
      .filter((project) => project.found)
      .map((project) => project.path)

    return { ok: true, learned: learn({ paths, skipUnreadable: true }) }
  } catch (problem) {
    return failure('learn', problem)
  }
}

// Adding an app to a workspace: the engine does all of it, and the Desktop only asks and shows the log.
import { addApp as add } from '../../../engine/src/add.ts'
import { assetsFor, requireAssets } from '../../../engine/src/assets.ts'
import { requireTools } from '../../../engine/src/doctor.ts'
import type { AddApp, AddResult } from '../shared/ipc.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

/**
 * `lore add <type> [name]` through the engine, inside the project, installing as the CLI does. The project is read
 * again afterwards, so the list shows the app the config now holds.
 */
export async function addApp(
  path: string,
  input: AddApp,
  projects: Projects,
  { onLog }: { onLog?: (chunk: string) => void } = {},
): Promise<AddResult> {
  try {
    await requireTools(['pnpm'])

    await add({
      ...requireAssets(assetsFor()),
      cwd: path,
      type: input.type,
      framework: input.framework,
      name: input.name,
      install: true,
      childOutput: onLog ?? 'stderr',
    })

    return { ok: true, project: projects.add(path) }
  } catch (problem) {
    return failure('add', problem)
  }
}

// Syncing a project: the engine does the work, commits it on a branch and writes the report; the Desktop runs it and
// shows the prompt.
import { assetsFor, requireAssets } from '../../../engine/src/assets.ts'
import { CliError } from '../../../engine/src/output.ts'
import { lastSyncPrompt, syncProject } from '../../../engine/src/sync.ts'
import type { SyncResult } from '../shared/ipc.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

/**
 * `lore sync` through the engine. The log is the output of the reference generations, the older of which is most of
 * the wait. The project is read again afterwards, since its config now names the new version.
 */
export async function syncProjectAt(
  path: string,
  projects: Projects,
  { onLog }: { onLog?: (chunk: string) => void } = {},
): Promise<SyncResult> {
  try {
    const synced = await syncProject({
      ...requireAssets(assetsFor()),
      cwd: path,
      childOutput: onLog ?? 'stderr',
    })

    return { ok: true, synced, project: projects.add(path) }
  } catch (problem) {
    return failure('sync', problem)
  }
}

/** The prompt of the project's last sync, in the CLI's words; undefined when it was never synced. */
export function syncPrompt(path: string): string | undefined {
  try {
    return lastSyncPrompt(path)
  } catch (problem) {
    if (problem instanceof CliError) return undefined
    throw problem
  }
}

import { internalApi } from '@/api'
import type { Config } from '@/config'

// Once a day, from the schedule in src/schedule.ts: the API deletes the sessions that ended long ago. A missed day is
// caught up by the next, and running it twice changes nothing.
export async function pruneSessions(config: Config): Promise<void> {
  const { deleted } = await internalApi(config).pruneSessions()

  console.log(JSON.stringify({ job: 'prune-sessions', message: 'sessions pruned', deleted }))
}

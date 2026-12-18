import type { ScheduledHandler } from 'aws-lambda'
import { internalApi } from '@/api'
import { loadConfig } from '@/config'

// Once a day, from the schedule in template.yaml: the API deletes the sessions that ended long ago. A missed day is
// caught up by the next, and running it twice changes nothing.
export const handler: ScheduledHandler = async () => {
  const { deleted } = await internalApi(loadConfig()).pruneSessions()

  // One JSON line, which Lambda's JSON log format keeps as fields.
  console.log(JSON.stringify({ message: 'sessions pruned', deleted }))
}

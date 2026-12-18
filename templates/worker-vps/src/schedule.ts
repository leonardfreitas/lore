import { Cron } from 'croner'
import type { Config } from '@/config'
import { pruneSessions } from '@/jobs/prune-sessions'

// Every job the worker runs: when, in UTC, and the variable that switches it on, which a new environment starts
// without, as the Lambda's ScheduleState starts DISABLED.
export const JOBS = [
  { name: 'prune-sessions', pattern: '0 3 * * *', state: 'PRUNE_SCHEDULE_STATE', run: pruneSessions },
] as const

// Starts each job switched on, never over a run of itself still going (`protect`), and logs a failure as one JSON line
// instead of ending the process, so the next run still happens.
export function startSchedule(config: Config, env: NodeJS.ProcessEnv = process.env): Cron[] {
  return JOBS.filter((job) => env[job.state] === 'ENABLED').map(
    (job) =>
      new Cron(
        job.pattern,
        {
          name: job.name,
          timezone: 'UTC',
          protect: true,
          catch: (error) =>
            console.error(JSON.stringify({ job: job.name, message: 'failed', error: String(error) })),
        },
        () => job.run(config),
      ),
  )
}

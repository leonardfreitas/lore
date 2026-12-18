import { loadConfig } from '@/config'
import { startSchedule } from '@/schedule'

// The worker's process: the jobs on their schedules, until Docker stops it. A stop waits for nothing: a job cut short
// is caught up by its next run, as every job is safe to repeat.
const jobs = startSchedule(loadConfig())

console.log(
  JSON.stringify({
    message: 'worker started',
    jobs: jobs.map((job) => ({ name: job.name, next: job.nextRun()?.toISOString() })),
  }),
)

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    for (const job of jobs) {
      job.stop()
    }
    process.exit(0)
  })
}

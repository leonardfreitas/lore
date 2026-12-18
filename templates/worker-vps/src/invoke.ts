import { loadConfig } from '@/config'
import { pruneSessions } from '@/jobs/prune-sessions'

// `pnpm invoke`: the job run once on this machine, against the API in .env, without waiting for its schedule.
await pruneSessions(loadConfig())

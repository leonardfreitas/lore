import { readFileSync } from 'node:fs'
import type { Context, ScheduledEvent } from 'aws-lambda'
import { handler } from '@/handlers/prune-sessions'

// `pnpm invoke`: the job run once on this machine, against the API in .env, with the event the schedule sends.
const event = JSON.parse(readFileSync('events/schedule.json', 'utf8')) as ScheduledEvent

await handler(event, {} as Context, () => undefined)

# Scheduling jobs with croner

## Rule

Run the worker as one long-running Node process that schedules its jobs with `croner`, from the list in
`src/schedule.ts`: each job's cron expression in UTC, `protect: true` so a run never starts over one still going, and
a variable that switches it on, which a new environment starts without. Let a failed run be logged as one JSON line,
never end the process.

Give the worker no queue. Work that must run once per item, with retries and a place for what keeps failing, belongs
in a worker on Lambda, with SQS.

## Rationale

A job that overlapped itself would run twice at once; one that ended the process would stop every other job until the
restart. A timer of one's own drifts, overlaps, and runs on every start.

## Applies to

`src/schedule.ts` and `src/main.ts` in a worker of kind `vps`.

## Examples

```
✅  { name: 'prune-sessions', pattern: '0 3 * * *', state: 'PRUNE_SCHEDULE_STATE', run: pruneSessions }
❌  setInterval(pruneSessions, 24 * 60 * 60 * 1000)       drifts, overlaps, and runs on every start

✅  catch: (error) => console.error(JSON.stringify({ job, message: 'failed', error: String(error) }))
❌  an uncaught rejection                                   ends the process, and every other job with it
```

## Enforcement

**Tests.** The schedule's test checks that a job runs only once switched on, and never over itself.

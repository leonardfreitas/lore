# Workers

## Rule

Write work that runs on a schedule, or from a queue, in a worker: an app of the workspace, in `apps/<name>`. Reach the
project's data only through the API's internal routes (`features/workers/api/internal-routes.md`), with the API's
`WORKER_TOKEN`. Give a worker no database credential, and import nothing from the API's code.

Write each job as one handler that calls one internal route. Put the work itself in the API, in the use case that
route calls, where every other rule of the project applies.

Make a job harmless to run twice: a retry, or a missed run caught up by the next, changes nothing it should not.

Let a job that fails throw, so the platform records the run as failed and retries it where it can. Log one JSON line
when it succeeds, saying what it did.

To add a job, add its internal route and use case to the API first, then the handler, its call in `src/api.ts`, its
schedule or queue, and its test.

## Rationale

The API is where the data and its rules live. A worker that read the database itself would carry a second copy of
those rules, and a Lambda that scales would open a connection per run until the database refused the API. Through
the internal routes, a worker stays a thin trigger, and a job that misbehaves is one route to fix.

A schedule runs late, twice, or not at all, and a queue delivers again. A job safe to repeat makes all of that
ordinary.

## Applies to

Every app of type `worker`, and every internal route of the API.

## Examples

```
✅  handler → internalApi(config).pruneSessions() → POST /api/internal/sessions/prune → PruneSessionsUseCase
❌  handler → new pg.Client(process.env.DATABASE_URL)          a second copy of the rules, a connection per run

✅  throw on a refused call                                     the run is marked failed, and retried
❌  catch it and log                                            the run reads as a success
```

## Enforcement

**Tests.** Each job's test checks the route it calls, the token it sends, and that a refusal fails the run. The API's
`internal.controller.spec.ts` checks that the routes answer 404 without the token.

**Review only.** That a job is harmless to run twice, and that a worker holds no database credential.

# Observability

## Rule

Expose two public health routes. `/api/health/live` checks nothing. `/api/health/ready` checks the database and
answers 503 when it is down.

Connect to the database explicitly before the application listens.

Do not install an error-reporting or tracing service by default. A project has structured logs and these two routes,
and nothing else, until its owner chooses otherwise. Once one is installed, send it only a 5xx, never a body, and no
personal data beyond the user's id.

## Rationale

Liveness and readiness answer opposite questions, *should I restart this process* and *should I send it traffic*, and
one endpoint forces one answer to both. The routine failure: the endpoint checks the database, the database wobbles,
and the orchestrator restarts a healthy process.

Connecting first means an unreachable database fails the boot instead of a request.

Error reporting is not installed because it requires a commercial account: an account, a DSN and eventually a bill is
a commercial decision made on the owner's behalf. The wiring is written down and absent until wanted.

**What reaches an error-reporting service leaves your perimeter**, readable by anyone with access to that project.
That is why the body never goes: on an authentication route it is the password. A 4xx is the client's mistake, and
counting it would fill the issue list with invalid input.

## Applies to

The server's entry point, the health controller, and `src/infra/observability/` once error reporting is installed.

## Examples

```
✅  GET /api/health/live     process is up, checks nothing
    GET /api/health/ready    database answers
❌  GET /api/health          used for both
```

## Enforcement

**Boot.** The health routes are registered once, and the database connects before listening.

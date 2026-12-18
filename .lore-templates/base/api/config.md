# Configuration

## Rule

Validate the whole configuration when the process starts, and fail the start when it is invalid. Name every invalid
setting at once, and never print a value.

Read the environment in exactly one place. Everything else receives the parsed configuration; nothing reads a setting
by a string key.

Keep secrets out of Git: the file that holds them locally is ignored, and only a sample with safe values is committed.

## Rationale

A setting read where it is used fails where it is used, which is in production, on the first request that needs it.
Validated at the start, it fails where someone is looking. A typed configuration also means a renamed setting breaks
the build at every consumer instead of reading `undefined`.

Reporting every failure at once turns eight missing settings into one cycle rather than eight. The value is never
printed because most of these are secrets, and a boot error goes to the orchestrator's log, which usually has more
readers than the database.

## Applies to

`src/infra/config/` and every consumer of a setting.

## Examples

```
✅  constructor(@inject(ENV) private readonly env: Env) {}
❌  const url = process.env.DATABASE_URL

✅  Invalid environment: DATABASE_URL, JWT_SECRET
❌  DATABASE_URL is invalid: postgres://admin:hunter2@prod-db/app
```

## Enforcement

**Boot.** The application does not start with an invalid configuration.

**Review only.** That nothing outside `src/infra/config/` reads `process.env`.

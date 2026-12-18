# Observability in MikroORM

## Rule

Check the database in `/api/health/ready` with `orm.checkConnection()`. Connect the ORM explicitly in `server.ts`,
before the application listens.

## Rationale

**MikroORM 7's `init` no longer connects.** Without the explicit connect, readiness reports the database down until a
first query, and no query reaches an instance that is not ready.

## Applies to

`server.ts` and `src/infra/http/controllers/health.controller.ts`.

## Examples

```
✅  await orm.connect()                   in server.ts, then listen
❌  MikroORM.init(…), then listen         ready answers 503 until something queries
```

## Enforcement

**Boot.** The ORM connects before listening.

# Error reporting with Sentry

## Rule

Sentry is not installed. When it is chosen, wire it exactly as follows:

- Install `@sentry/node`. Call `Sentry.init` in `src/infra/observability/instrument.ts`, with
  `Sentry.fastifyIntegration()` in `integrations`, and import that file as the first line of `server.ts`, before
  `reflect-metadata`.
- Give `fastifyIntegration` a `shouldHandleError` that uses the status the error handler resolves, so only a 5xx
  becomes an event. Use the `statusOf` that `error-handler.ts` exports rather than writing a second mapping.
- Do not call `setupFastifyErrorHandler`: in `@sentry/node` 11 it does nothing.
- Attach the request id as a tag, and the user's id when a session exists. Leave PII sending off. Never attach a
  request body.

## Rationale

`Sentry.init` must run before other modules load, because the instrumentation patches them as they are imported. The
status comes from our mapping because a domain error carries a `kind`, not a status: a filter reading the error alone
would count a 404 as a 500.

## Applies to

`server.ts` and `src/infra/observability/`, once Sentry is installed.

## Examples

```
✅  Sentry.fastifyIntegration({ shouldHandleError: (error) => statusOf(error) >= 500 })
❌  Sentry.setupFastifyErrorHandler(app)
```

## Enforcement

**Review only, and this is the weakest line in the project:** that `instrument.ts` stays the first import. Reordering
imports, or a formatter doing it unasked, silently stops the instrumentation, and nothing fails.

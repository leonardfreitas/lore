# Logging in Fastify

## Rule

Log through Fastify's built-in Pino: `request.log` inside a request, `app.log` outside one. Do not add a second
logging library.

Keep Fastify's request logging on, and the `redact` paths in `src/infra/http/app.ts`. Silence a health route with
`logLevel: 'silent'`. Render the logs with `pino-pretty` in development only, as a dev dependency.

## Rationale

Fastify gives each request a child logger carrying its id, so the id needs no second storage mechanism.

Pretty-printing in development changes only how bytes are rendered for a person; nothing depends on the output
format. That is why this environment difference is allowed where the error-response one is not.

## Applies to

Every file that logs, and `src/infra/http/app.ts`, where the logger is configured.

## Examples

```
✅  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]']
✅  { config: { public: true }, logLevel: 'silent' }      on a health route
❌  console.log(…)                                       no request id, no level
```

## Enforcement

**Configuration.** Redaction and the silenced routes are set once.

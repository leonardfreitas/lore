# Errors in Fastify

## Rule

Map a `kind` to a status, and build every problem document, in `src/infra/http/errors/error-handler.ts`, registered
with the not-found handler once when the application is built. Throw `HttpError` only from `src/infra/http`.

Take the request id through Fastify's `requestIdHeader` and `genReqId`.

## Rationale

Fastify's own errors, the validator's and the domain's all pass through the one handler, so a client parses one
format.

Fastify writes the request id into every log line of the request, not only the one at the moment of failure, since
most investigations begin with what the request did before it threw.

## Applies to

`src/infra/http/errors/` and `src/infra/http/app.ts`.

## Examples

```
✅  throw new ProfileNotFoundError()                    the handler answers 404
❌  return reply.code(404).send({ error: 'not found' })  a shape of its own
```

## Enforcement

**Boot.** The error handler and the not-found handler are registered once when the application is built, so no route
produces a different shape by accident.

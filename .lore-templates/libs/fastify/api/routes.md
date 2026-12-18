# Routes in Fastify

## Rule

Write a controller as a Fastify plugin declared with `function`, and register it with
`prefix: '/api/v<n>/<resource>'`. Its handler resolves one use case from `app.container`. Answer a `POST` with
`reply.code(201)`.

Declare every route's schemas from the module's `dto/`: `body`, `querystring` and `params` for what enters,
`response` for what leaves, keyed by status.

## Rationale

Fastify serializes through the response schema and drops every field it does not list, which is how the base's
*only what the schema lists leaves* holds. A route with no response schema would fall back to `JSON.stringify` and
publish every column, which is why `src/infra/http/app.ts` refuses to start with one.

## Applies to

Every controller under `src/infra/http/controllers/`, and `src/infra/http/app.ts`, where the prefixes, the compilers
and the documentation are registered.

## Examples

```
✅  app.register(billingAccountsController, { prefix: '/api/v1/billing-accounts' })

✅  body: updateProfileSchema
    response: { 200: profileResponseSchema }
❌  { schema: { body: … } }             no response: every column leaves
```

## Enforcement

**Boot.** `src/infra/http/app.ts` refuses to start when a route under `/api/v` declares no response schema, and names
it. The compilers, the prefix and the documentation are registered once there, so a route cannot opt out of them by
accident.

# Internal routes

## Rule

Serve what only a worker calls from `internal.controller.ts`, under `/api/internal`. Mark each route `public`, since a
worker has no person's session, and `hide` it from the API's documentation. The controller's hook admits a request
only with `Authorization: Bearer <WORKER_TOKEN>`, compared in constant time, and answers 404 otherwise, the API
without a `WORKER_TOKEN` included.

Let each route call one use case and answer what it did, as `{ deleted: 3 }`.

## Rationale

An internal route does what no person may: delete sessions across accounts, run the API's own housekeeping. A 404
says nothing about whether the route exists, so a scan learns nothing, and an API with no worker answers exactly as one
whose routes were never written.

## Applies to

`src/infra/http/controllers/internal.controller.ts` and every use case it calls.

## Examples

```
✅  POST /api/internal/sessions/prune      Bearer <WORKER_TOKEN>  → 200 { deleted: 3 }
❌  POST /api/internal/sessions/prune      a person's session      → 200
❌  without the token                                              → 401   says the route exists
```

## Enforcement

**Tests.** `internal.controller.spec.ts` answers 404 without the token, with another one, and when the API has none.

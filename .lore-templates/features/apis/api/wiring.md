# Wiring a basic API

## Rule

**Let only the first API call a basic API.** A basic API is every API after the first in `apps/`, born without
sign-in. No client calls one, and no worker: a worker that needs a basic API calls a route under the first API's
`/api/internal`, and that route calls it.

Give each basic API a token of its own, `SERVICE_TOKEN`. Admit a request under its `/api` only with
`Authorization: Bearer <SERVICE_TOKEN>`, compared in constant time, and answer 404 otherwise, the basic API without a
`SERVICE_TOKEN` included. Health and readiness stay open, and so does the documentation development serves. The first API holds each basic API's address and token as
`<NAME>_URL` and `<NAME>_TOKEN`, after the basic API's folder: `BILLING_URL` and `BILLING_TOKEN` for `apps/billing`.

Give a basic API no session and no person. The first API checks the session, then sends what a route needs as data
of that route, like any other field: `POST /api/invoices { accountId }`. A basic API never learns who is asking from
a header, and has no `request.user`.

In the first API, reach a basic API as anything outside the process: behind a port of the domain, with its adapter
under `src/infra` (`base/api/structure.md`).

## Rationale

The first API holds the sessions, so it is the only one that knows who the person is. Keeping it the one door means
no basic API verifies a session, no signing secret is shared, and the clients keep the one address and the one
contract they have. A worker that goes through it too leaves one path to every basic API, and carries no secret of a
basic API's.

A token per basic API means a leaked one opens that API and no other, and changing it touches two files. A 404 says
nothing about whether a route exists, as the internal routes answer a worker without its token.

An id sent as data says in the route what the route needs: its schema validates it, its documentation shows it, and
a test sends it as any other field. A header read into the request would be a second, hidden input, and a basic API
with a notion of "the current person" would be halfway to a sign-in of its own.

## Applies to

Every basic API, whose `src/infra/http/hooks/service-token.hook.ts` holds the token, and the code of the first API
that calls one: its port, its adapter and its configuration. `lore new` and `lore add` write each basic API's token
into its `.env`, and the same one, beside its address, into the first API's.

## Examples

```
✅  apps/api     → POST <BILLING_URL>/api/invoices   Bearer <BILLING_TOKEN>   { accountId }
✅  apps/jobs    → POST <API_URL>/api/internal/invoices/close                 the first API calls billing
❌  apps/web     → <BILLING_URL>                     a client reaches a basic API
❌  apps/jobs    → BILLING_TOKEN                     a worker holds a basic API's token
❌  apps/billing   reads X-User-Id                   who is asking travels outside the route's data
❌  apps/billing   without the token → 401           says the route exists
```

## Enforcement

**Tests.** `service-token.hook.spec.ts` lets the token in, answers 404 without it, with another one and when the API
has none, and leaves health open. The hook guards every route under `/api`, the ones written later included.

**Review only.** That no client or worker holds a basic API's address or token, and that a basic API takes no person
from a header.

# Route defaults

## Rule

Serve every route at `/api/v<n>/<resource>`. `/api/auth/*`, `/api/health/*` and `/api/docs`, and with MCP
`/api/mcp`, `/api/oauth/*` and `/.well-known/*`, are the only routes outside a version. They answer with the statuses
their own contracts set.

Name resources in the plural, kebab-case for compound words. Use REST verbs. A `POST` answers `201`; every other
method answers `200`.

Write one controller per module, `src/infra/http/controllers/<module>.controller.ts`.

Name an output schema after the entity: `profile-response.dto.ts`. Name a second shape by its difference:
`profile-summary-response.dto.ts`.

Tag every route with its module. Describe by hand only what a schema cannot say: a non-obvious status, an error a
route answers on purpose. Serve the documentation UI outside production only.

## Rationale

The prefix makes the authentication and protocol routes fall out of the ordinary convention instead of each becoming
the one route with an exception in its path. They stay outside a version because what shapes them is what they
implement, OAuth's discovery above all, whose addresses are fixed by its RFCs.

Versioning costs five characters today and a coordinated migration of every consumer later, including a published
mobile app that does not update when you want it to. It goes in the URI rather than a header because a version in the
URL appears in logs, caches, a `curl` line and an error report: exactly where you look when v1 breaks.

The OpenAPI document is generated from the same schemas the routes validate with. A description written by hand beside
them is the copy nobody updates, and documentation that lies is worse than none, because consumers trust it.

`201` on `POST` is the status code clients already receive: the rule was Nest's default before, and is written down
now that no framework supplies it.

## Applies to

Every controller under `src/infra/http/controllers/`, and every output schema.

## Examples

```
✅  /api/v1/billing-accounts
❌  /billingAccount

✅  profile-response.dto.ts            profile-summary-response.dto.ts
❌  profile-response-2.dto.ts          says nothing of how it differs
```

## Enforcement

**Review only.** Resource naming, `201` on `POST`, and the names of output schemas.

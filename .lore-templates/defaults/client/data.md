# Data defaults

## Rule

Keep the contract in `src/api-contract/`: `createClient`, which builds every URL including the `/api/v1` prefix, the
`ApiError`, and the hand-written request and response types. In a monorepo the same directory is
`packages/api-contract`. **Let the app inject the transport** (`createClient({ baseUrl, fetch })`), with
`credentials: 'include'` on the web configured there, once.

Declare request and response types by hand. Do not generate a client from the OpenAPI document, and **do not
`import type` an entity from the API package**.

Let the client parse every `application/problem+json` body into one `ApiError` carrying `status`, `title`, `detail`,
`requestId` and the `errors` map, and throw it.

## Rationale

Types are written by hand because generated ones arrive as deeply nested `paths[…][…][…]` shapes that every project
then wraps in aliases to make usable. The cost accepted in exchange is real and silent: the API renames a field, the
client keeps compiling against its own copy, and the failure appears as `undefined` on a screen.

**Importing the entity type from the API package looks like the obvious fix and is unsound.** Responses pass through
the route's output schema, which drops every field it does not list, so a property can remain on the entity type while
missing from the JSON; and a `Date` on the entity arrives as an ISO string. The shared type would promise `tenantId`
on a payload that never carries it: a type that lies, which is worse than the duplication it removes.

**The contract lives in one directory, not beside each feature, so that one template serves both architectures.** The
monorepo form moves `api-contract/` whole into `packages/api-contract` and changes one import prefix. **What it
costs:** a project that stays `alone` passes its transport as a parameter it never varies.

## Applies to

Every client (`web`, whatever its framework, and `mobile`). A public page that fetches on the server or at build time
uses the contract too.

## Examples

```
✅  type Profile = { id: string; displayName: string; createdAt: string }      written in api-contract/
❌  import type { Profile } from '@app/api/domain/users/entities/profile.entity'
```

## Enforcement

**Review only, and it fails silently:** that a hand-written type still matches what the API returns. Nothing checks
it, and the divergence appears as `undefined` at runtime. This is the known cost of not generating the client.

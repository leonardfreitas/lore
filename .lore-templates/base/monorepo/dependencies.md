# Dependencies

## Rule

Let an app depend on packages. **Never let an app depend on another app**, not even for a type.

Never let a package depend on an app.

**Never let an app read or write another app's database.** An API's database is that API's alone: what another app
needs of its data, it asks that API for.

## Rationale

An app depending on another app is tempting (importing a type from the API looks like the way to stop duplicating the
contract), and it is wrong twice. **The type is the wrong one:** a response passes through the route's output schema,
which drops every field it does not list, so a property can be present on the type and absent from the JSON. **And an
app is deployable:** the dependency means building one requires the other, CI needs both for either, and the boundary
between two things with separate lives stops existing.

`import type` does not rescue it. It is erased at runtime and needed everywhere else (by the compiler, the editor, CI),
and nothing stops somebody swapping it for a value import when the type later becomes a constant.

If two apps need the same thing, it belongs in a package.

A database is the same boundary at runtime. The API that owns it is the only one that applies its rules and changes
its tables; an app that read it directly would carry a second copy of those rules, and break the day a migration
renamed a column it never knew it used.

## Applies to

Every `package.json` and every import in the workspace.

## Examples

```
✅  apps/web  → packages/api-contract
❌  apps/web  → apps/api
❌  apps/web  → import type { User } from '../../api/src/…'

✅  apps/api  → <BILLING_URL>/api/invoices
❌  apps/api  → billing's DATABASE_URL
```

## Enforcement

**Review only.** That no app imports from another app, and that no app holds another's `DATABASE_URL`.

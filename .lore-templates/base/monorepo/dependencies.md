# Dependencies

## Rule

Let an app depend on packages. **Never let an app depend on another app**, not even for a type.

Never let a package depend on an app.

## Rationale

An app depending on another app is tempting (importing a type from the API looks like the way to stop duplicating the
contract), and it is wrong twice. **The type is the wrong one:** a response passes through the route's output schema,
which drops every field it does not list, so a property can be present on the type and absent from the JSON. **And an
app is deployable:** the dependency means building one requires the other, CI needs both for either, and the boundary
between two things with separate lives stops existing.

`import type` does not rescue it. It is erased at runtime and needed everywhere else (by the compiler, the editor, CI),
and nothing stops somebody swapping it for a value import when the type later becomes a constant.

If two apps need the same thing, it belongs in a package.

## Applies to

Every `package.json` and every import in the workspace.

## Examples

```
✅  apps/web  → packages/api-contract
❌  apps/web  → apps/api
❌  apps/web  → import type { User } from '../../api/src/…'
```

## Enforcement

**Review only.** That no app imports from another app.

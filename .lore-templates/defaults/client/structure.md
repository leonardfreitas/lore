# Structure defaults

## Rule

Put a feature in `features/<name>/`. Put shared code in one of four places and nowhere else:

- `components/ui/`: visual primitives
- `api-contract/`: the wire contract with the API (`base/client/data.md`)
- `lib/`: pure functions, with no state and no framework
- a named feature: anything with behaviour

A web app built for search engines adds `layouts/` where its framework has them. Do not create a `shared/` or
`common/` folder.

Resolve `@/` to the app's own `src/`.

## Rationale

A `shared/` folder has no admission criterion: *is this shared?* answers yes for anything used twice, so it only
grows. Requiring a name forces the question *what is this*, and something nobody can name is not ready to be promoted.
Not everything shared is a component, either: formatting a date is a function in a file. **If it uses React, it does
not belong in `lib/`.**

## Applies to

Every file under `src/` of every client.

## Examples

```
✅  lib/format-currency.ts          // pure
    features/notifications/         // has behaviour, has a name
❌  shared/utils.ts
    shared/hooks/use-notifications.ts
```

## Enforcement

**Review only.** That no `shared/` folder appeared, and that nothing in `lib/` holds state.

**Worth knowing:** in a monorepo, `@/` means something different in each app, so a file moved between apps can
compile while pointing somewhere else.

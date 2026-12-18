# TypeScript

## Rule

Configure TypeScript with `module` and `moduleResolution` both `nodenext`, `target` `ES2023`, `strict` on,
`strictPropertyInitialization` off. Use `bundler` for `moduleResolution` in a client app (`web`, `mobile`), where a
bundler resolves modules.

Add `noUncheckedIndexedAccess`. Do not add `exactOptionalPropertyTypes`.

Run `tsc --noEmit` in `.githooks/pre-push`.

## Rationale

`nodenext` is one of the three values MikroORM v7 accepts, and it is what Node itself resolves.

`strictPropertyInitialization` is off because an entity's columns are filled by hydration or by the database, not by
its constructor, so the flag reports an error about something correct. The cost is real and wider than entities: with
it off, **any** class may declare a property that is never assigned and the compiler stays quiet.

`noUncheckedIndexedAccess` is added because `rows[0]` treated as present is the most common source of a runtime
`undefined`. `exactOptionalPropertyTypes` is left out because it is the one strictness flag whose friction lands in
library types rather than in your own code.

## Applies to

Every project, of every type. Client apps differ only in `moduleResolution`.

## Examples

```
✅  const first = rows[0]; if (!first) return
❌  const first = rows[0]!
```

## Enforcement

**Compiler.** `strict` and `noUncheckedIndexedAccess` are enforced on every build and by the pre-push hook.

**Review only.** That `strictPropertyInitialization` being off did not leave an uninitialised property somewhere
outside an entity.

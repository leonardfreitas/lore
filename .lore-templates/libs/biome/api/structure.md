# Structure checked by Biome

## Rule

Keep the override for `src/domain/**` in the API's `biome.jsonc`, with `style.noRestrictedImports` as an allowlist:
a group of patterns that refuses `**` except the libraries the defaults allow, `@/domain/**` and the languages, and
`@mikro-orm/core` restricted by `paths` to `allowImportNames`. A library the domain may newly import is added there,
with its reason.

Keep `performance.noBarrelFile` on.

## Rationale

The check reads the same list the defaults write, so allowing a library is one change in one place, and forgetting the
check is impossible: an import the list does not name fails the lint. A pattern of `**` with exceptions is how Biome
expresses an allowlist; `paths` alone can only name what is refused.

## Applies to

The API's `biome.jsonc`.

## Examples

```
✅  "patterns": [{ "group": ["**", "!zod", "!tsyringe", "!@mikro-orm/core", "!@/domain/**", …], "message": … }]
❌  "paths": { "fastify": "…", "@mikro-orm/postgresql": "…" }     refuses what it names, and nothing else
```

## Enforcement

**Lint.** An import in `src/domain/` that the list does not allow fails `biome check`, in the pre-commit hook and in
the CI.

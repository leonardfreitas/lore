# A Next app in a workspace

## Rule

Import a workspace package as it is, by its name: a Next app consumes its TypeScript source with no configuration.
Do not add `transpilePackages`.

## Rationale

Next 16 compiles a workspace package's source by itself: a page importing it builds, stays static, and renders the
imported value, verified in a composed workspace. Older guidance asking for `transpilePackages` no longer applies.

## Applies to

A web app on Next that imports a package of the workspace.

## Examples

```
✅  import { createClient } from '@app/api-contract'
❌  transpilePackages: ['@app/api-contract']
```

## Enforcement

**CI.** `pnpm build` builds every page that imports the package.

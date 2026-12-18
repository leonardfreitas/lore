# A Vite app in a workspace

## Rule

Import a workspace package as it is, by its name: a Vite app consumes its TypeScript source with no configuration.

## Rationale

The package's `exports` points at `src/index.ts`, `tsc` with `moduleResolution: bundler` typechecks through it, and
`vite build` bundles it, verified in a composed workspace. Configuration added for it would solve a problem that does
not exist.

## Applies to

A web app on Vite that imports a package of the workspace.

## Examples

```
✅  import { createClient } from '@app/api-contract'
❌  an alias or a plugin in vite.config.ts to reach the package
```

## Enforcement

**CI.** `pnpm build` bundles the package with the app.

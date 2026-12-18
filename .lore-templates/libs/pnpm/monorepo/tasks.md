# Tasks with pnpm

## Rule

Start every app from the root with `pnpm -r --parallel dev`, behind `node scripts/ports.mjs --all`, which frees every
app's port first. Start one app with `"<app>": "pnpm --filter <app> dev"`. Run `lint`, `typecheck` and `test` through
`pnpm -r`.

Do not add a task runner.

## Rationale

`pnpm -r` runs in topological order, so the orchestration usually credited to a task runner already exists. What does
not exist is caching, and caching pays once a build hurts, which a freshly generated workspace does not.

## Applies to

The scripts of the workspace root's `package.json`.

## Examples

```
✅  pnpm web                    the app you are working on
✅  pnpm dev                    every app
❌  turbo run dev               a runner for a cache nothing needs yet
```

## Enforcement

**Review only.** A missing `dev` fails nothing: `pnpm -r` skips a package without the script, so the app simply does
not start.

**The reversal condition, stated so it is measurable rather than a feeling:** without caching, `pnpm -r typecheck`
runs `tsc` in every package from scratch every time. Turborepo belongs on the table the day that becomes annoying
enough for somebody to stop running it before pushing, not when the repository merely feels large.

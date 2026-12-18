# Testing with Vitest

## Rule

Run tests with Vitest in every type but `mobile`, which runs Jest. Collect only `test/**/*.spec.ts`, and `.tsx` in
`web`.

**A Vite web app turns route code splitting off under Vitest**, in `vite.config.ts`: `autoCodeSplitting` follows the
mode.

## Rationale

Split, a route's component is a module Vite transforms the first time a test renders it, inside the one second a
`find*` query waits, and on a loaded CI runner the first page of a test file missed it. The wait is not the problem
and is not raised: with the transform gone the same load passes, and past that load a longer wait fails the same tests
anyway. **What it costs:** the tests never load a route's lazy chunk; the build and its preview do.

## Applies to

Every test of `api`, `web` and `worker`.

## Examples

```
✅  tanstackRouter({ target: 'react', autoCodeSplitting: mode !== 'test' })
❌  tanstackRouter({ target: 'react', autoCodeSplitting: true })     the first render misses its wait in CI
```

## Enforcement

**Configuration.** `vitest.config.mts`, or `vite.config.ts` in a Vite web app, collects only `test/**`.

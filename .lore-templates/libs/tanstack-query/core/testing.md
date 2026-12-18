# Testing with TanStack Query

## Rule

Build every test's `QueryClient` with `createTestQueryClient()` from `@test/support/query-client`, never with
`new QueryClient()`: the defaults a test needs live there, once.

## Rationale

A query or mutation left without an observer once a test unmounts starts TanStack Query's five-minute
garbage-collection timer, which Jest's worker waits on until it is force-exited. `createTestQueryClient()` sets
`gcTime: Infinity` for both, so no timer starts, and `retry: false` for queries, so a failure shows at once: the two
defaults TanStack Query's testing guide gives. Vitest does not wait on the timer, and `web` uses the same helper so
that one rule holds in both.

## Applies to

Every test of a client that renders something using a query or a mutation.

## Examples

```
✅  const client = createTestQueryClient()
❌  const client = new QueryClient()           a five-minute timer, and three retries before a failure shows
```

## Enforcement

**Review only.** That no test builds its own `QueryClient`.

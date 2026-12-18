# SWC

## Rule

Run the API's TypeScript through SWC: `@swc-node/register` in development, `unplugin-swc` in tests, `@swc/cli` for
the build. Never `tsx`.

## Rationale

tsyringe needs the decorator metadata, and esbuild, which `tsx` runs on, does not emit it: a class injected by type
fails in development only, while build and tests pass. SWC is the one transformer that emits it in all three places,
and `tsc` only checks types.

## Applies to

Every script of the API that runs or builds its TypeScript.

## Examples

```
✅  node --watch -r @swc-node/register src/infra/http/server.ts
❌  tsx src/infra/http/server.ts              no decorator metadata: the first injection by type fails
```

## Enforcement

**Route tests**, which run through `unplugin-swc`, and **review only** for a script that swaps the transformer.

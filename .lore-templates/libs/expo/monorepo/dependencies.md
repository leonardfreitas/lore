# Expo's dependencies in a workspace

## Rule

Keep pnpm's default isolated linker. Do not set `nodeLinker: hoisted` for the mobile app.

## Rationale

Expo does **not** need a hoisted `node_modules`: a workspace with `api`, `web` and `mobile` on the isolated linker
bundles iOS and Android, verified with Expo SDK 57. Hoisting would give up the strict isolation that keeps phantom
dependencies out of every other app.

## Applies to

`pnpm-workspace.yaml` and `.npmrc` of a workspace holding a mobile app.

## Examples

```
✅  the default linker
❌  nodeLinker: hoisted
```

## Enforcement

**The installer.** Strict isolation refuses an import the mobile app did not declare.

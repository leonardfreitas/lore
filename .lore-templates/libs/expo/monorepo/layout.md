# An Expo app in a workspace

## Rule

Import a workspace package as it is, by its name: Metro resolves it with no configuration. Do not set `watchFolders`
or `nodeModulesPaths`.

## Rationale

Expo resolves workspace packages by itself from SDK 52. Older guidance about configuring Metro by hand no longer
applies. Verified with SDK 57: Metro bundles `@app/api-contract` as source, and Jest with `jest-expo` resolves it the
same way.

## Applies to

The mobile app of a workspace, and its `metro.config.js`.

## Examples

```
✅  import { createClient } from '@app/api-contract'
❌  config.watchFolders = [workspaceRoot]
```

## Enforcement

**Tests.** Jest resolves the package as Metro does, so a test importing it fails when resolution breaks.

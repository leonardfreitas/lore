# Biome in a workspace

## Rule

Keep Biome's shared settings (the formatter and the preset) in `biome.jsonc` at the root. Give each app that needs
more its own `biome.jsonc` with `"extends": "//"`, holding only what differs.

## Rationale

The apps genuinely differ (decorator parsing in `api`, the shadcn exceptions in `web`) while formatting and the preset
must not. `"extends": "//"` is Biome's own syntax for *inherit from the root, wherever it is*, and running `biome` from
the root respects every nested file. One configuration with overrides per directory was refused because every new app
would edit the shared file, and because composing it would mean merging JSON rather than moving a file.

## Applies to

Every `biome.jsonc` in the workspace.

## Examples

```
✅  apps/api/biome.jsonc   { "extends": "//", … the decorators }
❌  one root biome.jsonc with an override for every app
```

## Enforcement

**Review only.** That an app's file holds only what differs from the root's.

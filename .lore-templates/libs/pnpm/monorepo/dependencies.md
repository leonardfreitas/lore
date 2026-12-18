# Dependencies with pnpm

## Rule

Declare every external dependency's version once, in the catalog of `pnpm-workspace.yaml`, and reference it as
`catalog:` in each `package.json`. Give an odd major a **named** catalog (`tailwind3`), referenced as
`catalog:<name>`.

Depend on a workspace package with `workspace:*`.

## Rationale

Every entry in a package is then the identical line `"react": "catalog:"`, not a version to keep in sync, so declaring
per package costs nothing to maintain.

`workspace:*` rather than a range, because nothing here is published. A range on an internal package would describe a
choice that does not exist; `*` states what is true: the copy sitting next to it.

## Applies to

`pnpm-workspace.yaml` and every `package.json` in the workspace.

## Examples

```
✅  "react": "catalog:"            "@app/api-contract": "workspace:*"
❌  "react": "^19.0.0"             "@app/api-contract": "^1.0.0"
```

## Enforcement

**The installer.** pnpm's strict isolation refuses an import a package did not declare, in every workspace.

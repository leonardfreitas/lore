# TypeScript in a workspace

## Rule

Keep the compiler options in `tsconfig.base.json` at the workspace root. Extend it by relative path from each app and
package, overriding only what differs.

Do not use project references.

## Rationale

The base is a root file rather than a package because turning configuration into a package adds a `package.json`, a
workspace entry and a declared dependency in order to deliver one JSON file.

**Project references are refused for the same reason a package ships source:** they need `composite: true` and produce
a build order with intermediate artefacts, which brings back the failure of changing something and not seeing the
effect.

## Applies to

Every `tsconfig.json` in the workspace.

## Examples

```
✅  { "extends": "../../tsconfig.base.json", "compilerOptions": { "jsx": "react-jsx" } }
❌  a complete compilerOptions block per app
❌  "references": [{ "path": "../../packages/api-contract" }]
```

## Enforcement

**Review only.** That a new app extends the base rather than copying it.

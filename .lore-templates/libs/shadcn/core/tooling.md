# Tooling for shadcn

## Rule

Turn Biome's `a11y.noLabelWithoutControl` and `a11y.useSemanticElements` off for `components/ui/` only, through an
override. Keep both on everywhere else.

## Rationale

**The override is scoped because both rules are right in application code.** A generated `Label` receives `htmlFor`
through props the rule cannot see, and shadcn's `Field` uses `role="group"` deliberately. Turning them off
project-wide would remove the protection from the screens, where a label without a control is a real defect.

## Applies to

The `biome.jsonc` of every web app.

## Examples

```
✅  "overrides": [{ "includes": ["src/components/ui/**"], "linter": { "rules": { "a11y": { … "off" } } } }]
❌  "a11y": { "noLabelWithoutControl": "off" }        for the whole project
```

## Enforcement

**Lint.** Outside `components/ui/`, a label without a control fails the check.

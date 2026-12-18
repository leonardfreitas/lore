# Biome

## Rule

Run Biome's recommended preset, configured in `biome.jsonc`, with the reason for each rule added or disabled beside
it.

Run `biome check --staged --write --no-errors-on-unmatched` in `.githooks/pre-commit`.

## Rationale

`biome.jsonc` rather than `biome.json`, because the reason has to live beside the rule and JSON cannot hold a comment.

`--no-errors-on-unmatched` keeps a commit that stages no file Biome processes, such as a lone image, from failing the
hook.

## Applies to

Every project, of every type.

## Examples

```
✅  biome.jsonc      a rule, and the comment saying why
❌  biome.json       nowhere to write why
```

## Enforcement

**The pre-commit hook,** and the lint step of the CI.

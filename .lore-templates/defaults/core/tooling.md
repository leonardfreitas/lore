# Tooling

## Rule

Format and lint the staged files in `.githooks/pre-commit`. Check the types of the whole project in
`.githooks/pre-push`. Wire both with `"prepare": "node .githooks/install.mjs"`, which sets `core.hooksPath` inside a
Git repository, does nothing outside one, and fails when Git is present and the setting cannot be written.

Write a one-line reason in the lint configuration for any rule added or disabled.

## Rationale

**The hooks are split by cost.** Most of this project's guarantees are compiler guarantees, so a hook that only
formats lets through the class of error the rules most rely on. But a type check takes five to thirty seconds, and a
slow hook is one somebody bypasses with `--no-verify`, after which the formatter does not run either. Formatting is
instant and belongs on every commit; type checking needs to run before code leaves the machine, which is what pre-push
is.

**The hooks are wired by a script, not by `git config` directly,** because `prepare` runs on every install and
`git config` exits 128 outside a repository: an install inside a container, or from an archive, failed outright. A
shell guard was refused: pnpm runs scripts in the system shell, which on Windows is `cmd`, and `|| true` would also
swallow the real failure of a repository that could not be configured.

A short lint configuration is one somebody reads before disagreeing with it. The written reason stops nobody from
adjusting and guarantees the configuration explains itself a year later.

## Applies to

Every project, of every type.

## Examples

```
✅  // disabled: our DTOs are validated at runtime, not constructed
    "noUnusedVariables": "off"
❌  "noUnusedVariables": "off"
```

## Enforcement

**The hooks.** Formatting cannot reach a commit unformatted, and a type error cannot reach the remote, unless somebody
uses `--no-verify`, or never ran an install and so never got `core.hooksPath` configured.

**Review only.** That a disabled rule carries its reason.

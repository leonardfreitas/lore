# Dependency defaults

## Rule

Declare every external dependency's version once, for the whole workspace, and refer to it from each package.

Where two apps genuinely need different majors of one package, give the odd one an entry of its own, named after the
version it holds, and write beside it the condition that removes it.

Declare in each package every dependency that package imports. Keep the root's manifest for the workspace's tooling
only: nothing an app imports.

## Rationale

One version per dependency means *which version of X do we use* has a single place to look, with no exception to
check first. Restricting it to what more than one package uses would ask for a judgement that ages: when a second
package adopts something, somebody has to remember to move the version, nothing prompts them, and the project ends up
running two versions of one library until one breaks.

The named exception is visible by construction: it has a name, it sits in one place, and every other conflict still
fails.

Declaring per package keeps **phantom dependencies** out. With a library declared only at the root, an app imports it
and works without declaring it, harmless until somebody extracts that app, or removes the library elsewhere, and an
import breaks with nothing having changed.

## Applies to

Every `package.json` in the workspace.

## Examples

```
✅  each app declares the UI library it imports, at the workspace's one version
❌  the UI library declared only at the root, imported by every app
❌  two apps declaring two versions of it, with no named exception
```

## Enforcement

**Review only.** That the root's manifest gained nothing an app imports, and that a named exception says what removes
it.

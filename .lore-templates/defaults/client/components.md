# Components

## Rule

Extract a repeated class list on its **third** occurrence, and extract it as a component, never as a string constant.

Declare a component's variants as data, typed, in every component, including ones written by hand. Never build them
from conditionals inside a class string.

Edit a generated or shared primitive in place. Do not wrap it, and do not keep a parallel component around it.

Do not sort classes automatically.

## Rationale

The third occurrence is the threshold because the second is often not a repetition: two things that look alike today
and diverge next week. Extracting then couples them, and the next change needs a prop to tell them apart. A number is
arbitrary, and having one stops two developers and an assistant from each using a different threshold. A component
rather than a string constant, because a constant shares appearance without structure: every site still writes its
own wrapper, and there is nowhere to put the extra one when it is needed.

Variants declared as data say which combinations exist, so a typo does not compile, where a concatenated string lets
two conflicting variants coexist and the last class win by accident.

A wrapper around a primitive produces a parallel set (a `Button` around `ui/Button`), and then every screen has to know
which to import; half will import the wrong one, and the wrapper stops applying exactly where it mattered.

Class order in the attribute changes nothing: the CSS is generated in its own order, so sorting is cosmetic. Biome's
rule for it is experimental, its fix is classified unsafe and therefore does not run in the pre-commit hook. Revisit
it when the rule leaves the nursery group and its fix becomes safe.

## Applies to

Every component of every client.

## Examples

```
✅  third time the same list appears → <Card> component
❌  second time → const cardClasses = "flex items-center gap-2 …"

✅  edit components/ui/button.tsx
❌  components/button.tsx exporting a wrapper around ui/Button
```

## Enforcement

**Compiler.** Variants declared as data are typed, so a misspelled variant does not build.

**Review only.** That a third repetition was extracted, and that nobody wrapped a primitive instead of editing it.

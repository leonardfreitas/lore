# Components in shadcn

## Rule

Express variants with `cva`, in every component, including ones that did not come from shadcn.

Components are built on Base UI. **Change the rendered element with the `render` prop, never `asChild`.** Pass
`nativeButton={false}` when a button renders something that is not a `<button>`.

Import `cn` from the npm package **`cn`**.

## Rationale

shadcn copies files into the project rather than shipping a dependency, so the component is yours to edit.

`cva` is already how every installed component is written. Using conditionals alongside it would leave two variant
grammars in one project, divided by where a file came from, a boundary made of history rather than nature.

**`render`, because `asChild` does not exist here** and is what almost every tutorial and every assistant's training
shows: shadcn ran on Radix for years. The compiler rejects `asChild` on these components, and that is where the real
risk starts: an assistant meeting the error tends to satisfy it the wrong way, by dropping the `Button` for a styled
`Link` or by wrapping it. Base UI's own documentation states the difference in one line: Radix uses `asChild`, Base UI
uses `render`.

`cn` is published by shadcn, and the CLI now installs it in place of `clsx` and `tailwind-merge`. Code importing
either of those is copied from older material.

## Applies to

Every component under `src/` of every web app, whatever its framework: Vite, Next and Astro all build on shadcn and
Base UI.

## Examples

```
✅  <Button render={<Link to="/sign-in" />} nativeButton={false}>Sign in</Button>
❌  <Button asChild><Link to="/sign-in">Sign in</Link></Button>     // Radix's idiom

✅  cva('inline-flex …', { variants: { size: { sm: …, lg: … } } })
❌  className={`inline-flex ${size === 'sm' ? 'h-8' : 'h-10'} ${tone}`}
```

## Enforcement

**Compiler.** `asChild` on a Base UI component does not build.

**Things to know rather than discover:**

`shadcn init` can stop on an interactive prompt even with `-y`. Pass every choice as a flag
(`shadcn init -b base -p nova --no-monorepo -y`) rather than waiting on it.

Re-running the shadcn CLI for a component **overwrites** your edits: it neither versions nor merges. Reinstalling one
is a deliberate act with the diff inspected, not part of updating dependencies.

Biome's recommended preset rejects two things in generated primitives that are correct there, so those two rules are
off for `components/ui/` only (`libs/shadcn/core/tooling.md`). Anything else it reports in generated code is fixed in
place.

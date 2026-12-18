# Structure in an Astro app

## Rule

Keep a page's content in its own file under `src/pages/`: the HTML, the title and description it passes to its
layout, and the islands it mounts. **Do not push a page's content into a feature.**

Put what is interactive in `features/<name>/`: the React components, and the island a page mounts, exported from the
same file as the component it wraps. Keep the `.astro` shells pages share in `layouts/`, and shadcn's primitives in
`components/ui/`.

Name every file in kebab-case, `.astro` files included. Style `.astro` files with Tailwind as React does, and use a
primitive's variants (`buttonVariants`) for plain HTML.

## Rationale

A page is what a search engine reads, so its text, title and description belong together, and the `.astro` file is
the only place that holds all three. That is why Astro, like Next, keeps content in the route file, where Vite and
mobile keep thin routes pointing at features.

An island is exported beside the component it wraps so a page imports one name, and the feature's component stays
testable on its own.

kebab-case for `.astro` files too, although Astro's examples use PascalCase, because the conventions name every
source file that way, and a case-only rename does not register on macOS or Windows.

## Applies to

Every file under `src/` of a web app on Astro.

## Examples

```
✅  src/pages/[locale]/pricing.astro      → the content, its metadata and its islands
❌  src/pages/[locale]/pricing.astro      → renders <Pricing client:only="react" /> holding the whole page

✅  layouts/narrow.astro
❌  components/Header.astro      → layouts/ or a feature, in kebab-case
```

## Enforcement

**Review only.** That a page's text is in its `.astro` file.

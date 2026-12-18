# Structure in a Next app

## Rule

Keep a route's content in its own `page.tsx` or `layout.tsx`, alongside its `generateMetadata` and
`generateStaticParams`. **Do not push a page's content into a feature.** Put in `features/<name>/` what is reused
across routes.

Group routes by who they are for: `app/[locale]/(auth)/` for sign-in and its neighbours, `app/[locale]/(signed-in)/`
for what needs a session, and the public pages at the top. A feature a page renders interactively exports the small
client component the page uses, beside the form or list it wraps, reading the clients from `useClients()` and the
search params from `useSearchParams()`.

`components/ui/` holds shadcn's primitives, where its CLI installs them.

## Rationale

**Metadata is part of a page's content, not of its navigation.** A title, a description and a share image describe
that specific text, so separating them makes it easy to change one without the other, and a page with the wrong title
is a defect that surfaces only when somebody shares the link.

That is why Next departs from Vite and mobile, which both keep thin route files pointing at features. The departure
is not preference: only in the App Router does a route file carry SEO metadata, and that is precisely why a web app
is built on Next.

The forms keep the props they take on Vite, and only the small component beside them knows about Next. That keeps a
form the same file in both templates, so a fix to one is a copy to the other.

## Applies to

Every file under `src/` of a web app on Next.

## Examples

```
✅  app/[locale]/pricing/page.tsx        → the content and generateMetadata together
❌  app/[locale]/pricing/page.tsx        → renders <PricingPage/> from features/pricing
```

## Enforcement

**Review only.** That a page's metadata sits with its content.

**An asymmetry worth knowing:** Vite and mobile keep route files thin and push screens into features. Next does the
opposite, and only for the metadata reason above. It is deliberate rather than an inconsistency to tidy up.

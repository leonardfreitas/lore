# Rendering in Next

## Rule

Use the App Router. Do not use the Pages Router, and do not mix the two.

Fetch a public page's data in a Server Component or the static generation function, and pass it to client components
as props. Use revalidation where content changes without a deploy.

Put the signed-in area under `app/[locale]/(signed-in)/`, whose layout holds `<SignedIn>`. Its pages render client
components that fetch through TanStack Query and the contract, with the clients from `useClients()`.

Read search params in the browser, with `useSearchParams` inside a `<Suspense>`, so a page that takes them stays
static.

**Before writing Next code, read the guide for the installed version in `node_modules/next/dist/docs/`.** It wins over
anything remembered. Keep `agentRules: false` in `next.config.ts`.

## Rationale

**In the App Router a route becomes dynamic by accident.** Reading a cookie, a header or a search param inside a Server
Component switches the whole route to per-request rendering, with no error and no warning: a page that was instant
starts waiting on a server. Reading search params in the browser is what keeps sign-in and consent static while they
take a `redirect` or a `request`.

Making everything static forever breaks the first time somebody wants to publish a paragraph without calling a
developer, which is what revalidation is for.

**The installed documentation wins because Next says its own APIs moved.** Next 16 ships its guides inside the package
and, when `next dev` detects an AI coding agent, writes a block into `AGENTS.md` telling it to read them, creating
`AGENTS.md` and `CLAUDE.md` where none exist, which in a workspace means inside the app's directory, beside the
root's. The advice is kept here, where every other rule lives, and the automatic write is turned off so no second
context file appears on its own.

## Applies to

Every route under `app/`.

## Examples

```
✅  // app/[locale]/posts/page.tsx: a Server Component, public data
    const posts = await getPosts()
❌  // app/[locale]/posts/page.tsx
    'use client'
    const { data } = useQuery(postsQuery(api))

✅  // dynamic: the response depends on the visitor's country header
❌  const country = headers().get('x-country')     // no comment, whole route now dynamic
```

## Enforcement

**Review only, and this is the line that matters: nothing warns when a route slips into being dynamic.** The clue is
indirect: somebody added a cookie or header read three components down, and the page quietly stopped being static.
The symptom is latency, not an error. `next build` marks each route; every route of the template is `○`, static.

**Worth knowing:** most written material about Next describes the Pages Router, so an assistant without this document
mixes `getServerSideProps` with Server Components. They do not compose.

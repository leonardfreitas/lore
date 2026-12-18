# Routing in TanStack Router

## Rule

Define routes as files and let TanStack Router's Vite plugin generate the route tree. **Commit the generated tree.**

Put everything requiring a session under `routes/_authenticated/`, whose layout route redirects in its `beforeLoad`.

Validate every search param with a Zod schema in the route's `validateSearch`. Let path params take the types the
router derives from the file name.

Let TanStack Query own the cache. Use a route loader only to call `ensureQueryData`, and read the data in the component
through the Query hook. Never pass loader data down as props.

## Rationale

The generated route tree is committed because application code imports it, so without it `tsc` fails on a clean
clone, breaking CI and the editor of whoever just cloned, and making *run the dev server first* a prerequisite for any
task. The cost is merge conflicts on a generated file, always resolved by regenerating. A broken clone is worse than a
predictable conflict.

A search param is untrusted input that does not pass through the API on its way in. Left unvalidated, a component
feeding `?limit` into a request becomes the path by which a junk value reaches the server, which refuses it, but only
after a round trip and with an error the user cannot read.

The loader prefetches rather than fetches because two caches holding the same data is how *why did the screen not
update* becomes unanswerable. Data handed down as props sits in no cache, so invalidating after a mutation never
reaches it. The query key is shared between the loader and the component, through the factory
(`libs/tanstack-query/client/data.md`).

## Applies to

Every file under `routes/` of a web app on Vite.

## Examples

```
✅  routes/_authenticated/orders.tsx     → protected
    routes/sign-in.tsx                    → public

✅  validateSearch: z.object({ limit: z.number().max(100).default(20) })
❌  validateSearch: (s) => s as { limit: number }

✅  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery(api))
    // component: useSuspenseQuery(ordersQuery(api))
❌  loader: () => fetchOrders()
    // component: props.orders
```

## Enforcement

**Compiler.** `validateSearch` makes the search params' types reflect what survived validation, so a component cannot
read a field the schema does not produce.

**Review only.** That the loader prefetches rather than returning data the component consumes.

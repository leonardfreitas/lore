# Data in TanStack Query

## Rule

Give every query a factory in `api-contract/`, taking the client and returning the whole options object, so the key
and the fetch function travel together. Include in the key everything that changes the result: filters, cursor,
ordering.

Use `useInfiniteQuery` for paginated lists, with `getNextPageParam` returning `nextCursor`, or `undefined` once it is
null.

Invalidate explicitly in each mutation's `onSuccess`, building the key from the same factory. Never invalidate
everything.

## Rationale

The query factory settles by construction what would otherwise be discipline. Wherever something prefetches and
something else reads (a route loader on the web, a screen preloading the next one) a difference between their keys
fills one cache entry while the other is read, paying twice and gaining nothing, with no warning. A key that omits a
filter is the same class of fault: two screens share one entry and the second shows the first's data.

Invalidating everything is never wrong and makes a screen with six queries fire six requests on any save, which reads
as an application that is slow for no reason.

## Applies to

Wherever Query is used: in a Vite app and in mobile throughout, and in the signed-in part of a Next or Astro app,
which runs in the browser. There is no client-side cache on a server to key, invalidate or paginate.

## Examples

```
✅  export const ordersQuery = (api, filters) => ({ queryKey: ['orders', filters], queryFn: … })
❌  prefetch:  queryKey: ['orders']
    component: queryKey: ['orders', filters]

✅  onSuccess: () => qc.invalidateQueries({ queryKey: ordersQuery(api).queryKey })
❌  onSuccess: () => qc.invalidateQueries()
```

## Enforcement

**Structural.** The key and the fetch function cannot disagree, because the factory returns both.

**Review only, and both fail silently:** that a query key includes every filter that changes the result, and that a
mutation touching two resources invalidates both.

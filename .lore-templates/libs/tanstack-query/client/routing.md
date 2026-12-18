# Session changes in TanStack Query

## Rule

After signing in or signing up, `await` a `refetchQueries` of the session before navigating. Never `invalidateQueries`
for it.

On signing out, `clear()` the whole query cache.

## Rationale

**The session is the one query where invalidating fails silently.** The protected layout reads it with
`ensureQueryData`, which fetches only when the cache is empty, and a visitor without a session leaves `null` there,
which is not empty. `invalidateQueries` only marks it stale and refetches what a component observes, and nothing
observes the session. So the sign-in succeeds, the server holds a session, and the layout reads the cached `null` and
sends the visitor back to sign in. `refetchQueries` includes queries nobody observes and resolves once the new value
is cached. Following the loader rule and the invalidation rule to the letter is exactly how this defect is written.

`['profile', 'me']` holds whoever was signed in, which is why the cache is cleared whole.

## Applies to

Every form that signs in, and signing out, in every client.

## Examples

```
✅  await queryClient.refetchQueries({ queryKey: sessionQuery(auth).queryKey })
    await navigate({ to: redirect ?? '/' })
❌  await queryClient.invalidateQueries({ queryKey: sessionQuery(auth).queryKey })
    // the layout still reads the cached null

✅  await auth.signOut()
    queryClient.clear()
❌  await auth.signOut()
    await queryClient.refetchQueries({ queryKey: sessionQuery(auth).queryKey })
    // the next person signs in and reads the previous profile
```

## Enforcement

**Tests,** as the defaults describe. **Review only:** that no form invalidates the session instead of refetching it.

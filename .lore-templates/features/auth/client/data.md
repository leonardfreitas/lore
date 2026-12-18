# The session in a client

## Rule

Build the auth client once, with `createAuthClient` and `sessionQuery` from the contract, and give the API client its
`fetch`: `createClient({ baseUrl, fetch: auth.fetch })`. That fetch refreshes once on a 401 and repeats the request,
with one refresh for every request refused at once. The auth routes answer errors as every route does, in the
`ApiError`.

The web passes no token store and lives on its cookies. `mobile` passes a `TokenStore` over `expo-secure-store`, which
makes the client ask for bearer tokens and send them.

## Rationale

**The auth client is the one door every request goes through.** An access token lasts fifteen minutes, so any request
can meet a 401 that a refresh would answer. Doing that once, in the transport, means no screen knows tokens expire.
Several requests refused together share one refresh, because a second would present a token the first has already
rotated, and the API would read that as theft.

## Applies to

The app's entry point, where the clients are built, and `src/api-contract/auth.ts`.

## Examples

```
✅  createClient({ baseUrl, fetch: auth.fetch })     // refreshed and repeated on a 401
❌  createClient({ baseUrl, fetch })                 // the first expired token signs the user out
```

## Enforcement

**Tests.** `test/api-contract/auth.spec.ts` proves one refresh for every request refused at once, and the request
repeated after it.

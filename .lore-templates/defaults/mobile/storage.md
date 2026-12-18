# Storage defaults

## Rule

Persist the query cache on the phone, with a maximum age.

On signing out, clear the tokens, the persisted cache, and every stored key holding that person's data, kept as one
list the sign-out walks. Leave the device's preferences (theme, language) untouched.

Decide when writing each key whether it belongs to the person or to the device.

## Rationale

Persisting the query cache is what separates an app that opens showing yesterday's list while it refreshes from one
that opens blank with a spinner, which is what happens every time somebody opens it in a lift. A maximum age exists
because a cache without one presents months-old data as current with no way for the user to tell.

That persistence is also why signing out must clear more than the tokens: switching users on one device would
otherwise show the previous user's data. Wiping the storage wholesale instead would take theme and language with it,
so the same person returning finds the app as if it were new; security that punishes the common case gets switched
off by somebody.

## Applies to

Every write to persistent storage, and signing out.

## Examples

```
✅  clear tokens + query cache + the person's keys
❌  clear tokens only
❌  clear everything          // takes theme and language too
```

## Enforcement

**Review only.** That a new key holding a person's data joined the list the sign-out walks.

**Clearing on signing out does not address a lost device.** Nobody signs out of a phone that is gone: invalidating the
session remotely is server-side work, and wiping local storage is not the answer to theft.

# Session changes

## Rule

**In the protected layout, render nothing while the session is pending.** Redirect to sign in only once it has
arrived empty or failed to load.

**After signing in or signing up, read the session again, and wait for it, before navigating.**

**On signing out, drop everything cached about the person**, whether or not the sign-out request succeeded, then
navigate to sign in.

## Rationale

**A pending session is not a missing one.** The natural check, redirect when there is no session data, sends the
person who just signed in straight back to sign in whenever the layout mounts before the session arrives. Waiting
while pending must not become a way in either, so a session that failed to load redirects just like an empty one.

A layout that read *no session* before signing in keeps that answer cached. Navigating before the new session is read
lands on the layout holding the old answer, which sends the person back to sign in although the server holds their
session.

**Signing out needs more than the session.** A cached answer about *me* is keyed by what it means, not by who asked:
the profile holds whoever was signed in. Forgetting only the session lets the next person on the same device sign in
and read the previous person's profile. Dropping the whole cache is the only choice that stays correct when somebody
adds the next query without thinking about signing out; listing the user's queries one by one fails the day one is
forgotten. It drops them even when the request fails, because a server session left alive is a smaller harm than a
previous user's data left readable.

## Applies to

The protected layout of every client, every form that signs in, and signing out.

## Examples

```
✅  pending → nothing; empty or failed → sign in; present → the screen
❌  no data → sign in                       bounces the next sign-in back
```

## Enforcement

**Tests.** A test renders the app at a protected route, signs in, and expects the protected page. It must start from
the protected route: starting on the sign-in page never caches the empty session, and passes with the defect in place.
A second test signs one person out, signs another in, and expects the second person's data rather than the first's.

**Review only.** That every form signing in reads the session again, and that signing out drops the cache.

# Authentication

## Rule

**Protect every route by default,** in one place every request passes through. A route that needs no session says so
on itself, in the route's own declaration.

Read who is signed in at the edge, and pass their id to the use case as an argument. A use case never reads the
request.

## Rationale

A route protected by default is unprotected only by a word someone wrote on purpose, which a reviewer can see. A
route protected by a line each one must remember is unprotected by forgetting, which nobody sees: it works, for
everyone.

A use case that takes the person as an argument is the same use case behind a route, an MCP tool or a job, and its
test passes an id instead of building a request.

## Applies to

Every route, and every use case that acts for a person.

## Examples

```
✅  a health route declared public
❌  a route made public by leaving out a check     401 is the default

✅  execute(currentUser(request).id)
❌  execute(request)
```

## Enforcement

**Boot.** The protection is registered once, globally, so a route is unprotected only by an explicit declaration.

**Review only.** That each public route is deliberate: the one mistake that is invisible at runtime, because the
route works, for everyone.

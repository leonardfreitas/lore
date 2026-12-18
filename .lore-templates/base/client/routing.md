# Protected screens

## Rule

Protect every screen that needs a session by **where it lives**: under a layout that resolves the session before
anything inside renders. A public screen is one placed outside it. Never check for a session inside a screen.

**A client's protection is not security.** The API refuses on its own, and the client only spares the person a broken
screen.

## Rationale

Protection by placement means that for a screen to be born unprotected, somebody has to place it outside the layout
deliberately; forgetting is not enough. Checking inside each screen fails differently: the screen written tomorrow does
not check.

A forgotten redirect leaks nothing, because the API answers 401 to the request the screen fires; it costs a flash of
broken interface. That is stated so nobody treats the client as the boundary and relaxes on the server.

## Applies to

Every screen and route of every client.

## Examples

```
✅  a protected layout, and orders inside it
❌  orders at the top, with if (!user) inside the component
```

## Enforcement

**Structural.** A screen inside the protected layout cannot skip the check, because the layout runs first.

**Review only.** That a screen needing a session was not placed outside the layout.

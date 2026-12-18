# A Vite app's port

## Rule

Run a web app on Vite at port 5173, its framework's own. Keep it in `WEB_PORT` in the app's `.env`. A second Vite app in
the workspace takes 5174, and each one after it the port above.

## Rationale

`pnpm dev` starts every app at once, so two apps on one port fail only then. The framework's own port is the one its
documentation and every example assume.

## Applies to

A web app on Vite in a workspace, its `.env` and its `dev` script.

## Examples

```
✅  apps/web on 5173, apps/backoffice on 5174
❌  two Vite apps both on 5173
```

## Enforcement

**The script.** `scripts/ports.mjs` frees the port before the app starts, and offers the next free one when another
process holds it, rewriting `.env` and every URL that pointed at the old one.

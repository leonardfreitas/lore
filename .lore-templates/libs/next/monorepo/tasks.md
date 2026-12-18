# A Next app's port

## Rule

Run a web app on Next at port 3200, not the 3000 `next dev` defaults to, which the API holds. Keep it in `WEB_PORT`
in the app's `.env`. A second Next app in the workspace takes 3201, and each one after it the port above.

## Rationale

`pnpm dev` starts every app at once, so two apps on one port fail only then.

## Applies to

A web app on Next in a workspace, its `.env` and its `dev` script.

## Examples

```
✅  apps/web on 3200, apps/backoffice on 3201
❌  two Next apps both on 3200
```

## Enforcement

**The script.** `scripts/ports.mjs` frees the port before the app starts, and offers the next free one when another
process holds it, rewriting `.env` and every URL that pointed at the old one.

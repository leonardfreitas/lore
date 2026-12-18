# Structure in a Vite app

## Rule

Keep `routes/` for thin route definitions that point at features. A route file renders a feature and holds no screen
of its own. `components/ui/` holds shadcn's primitives, where its CLI installs them.

## Rationale

A route says *how you reach this screen*, and a feature *what this screen does*: the first changes for navigation
reasons, the second for product reasons. Keeping route files thin also matches mobile, so in a monorepo the same
feature looks the same in both apps.

`components/ui/` is not a preference: the shadcn CLI installs there, and moving it would mean editing every install
afterwards.

## Applies to

Every file under `src/` of a web app on Vite.

## Examples

```
✅  routes/_authenticated/orders.tsx     → renders features/orders
❌  routes/_authenticated/orders.tsx     → the whole screen, 200 lines
```

## Enforcement

**Review only.** That a screen did not grow inside `routes/`.

# Structure in the Expo app

## Rule

Keep files under `app/` thin: a route file renders a feature and holds no screen implementation. Let `app/` carry only
navigation: route files, `_layout.tsx`, and groups such as `(tabs)` and `(auth)`.

Write the visual primitives in `components/ui/` by hand.

## Rationale

`app/` is a URL namespace: everything in it has a public path attached. Putting a screen's implementation there mixes
*how you reach this screen* with *what this screen does*, and the first changes for navigation reasons while the
second changes for product reasons. Keeping route files thin also matches the Vite app, which matters in a monorepo:
the same feature exists in two apps, and if one puts the screen in the route while the other puts it in the feature,
comparing them becomes translation.

`components/ui/` holds the same kind of thing as on the web. Only its origin differs: on the web those files come from
the shadcn CLI, and here they are written by hand from the start. Dropping the folder would force naming a button as a
feature, and a feature is a slice of product: a button can be named, it simply is not one.

## Applies to

Every file under `src/` of the mobile app.

## Examples

```
✅  app/orders.tsx            → renders <OrderList/>
    features/orders/order-list.tsx
❌  app/orders.tsx            → the whole screen, 200 lines

✅  components/ui/button.tsx
❌  features/button/
```

## Enforcement

**Review only.** That a screen did not grow inside `app/`.

**Worth knowing rather than discovering:** the web's `components/ui/` is maintained by the shadcn CLI, which
overwrites on reinstall. Here there is no CLI, so nothing overwrites, and equally nothing brings improvements from
upstream.

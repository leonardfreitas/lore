# Structure

## Rule

Organise a client by feature: a feature's components, hooks and queries together, in a folder named for it.

**Do not organise by type.** There is no root folder of components, hooks, pages or screens holding every feature's
files.

## Rationale

Feature-first is the same axis the API uses for modules, so *where do I go to change orders* has one answer at both
ends of the project. A change then touches one folder instead of five. Organising by type optimises for *show me every
hook*, which nobody asks; organising by feature optimises for *change this feature*, which is every task. This rule is
written negatively because `components/`, `hooks/`, `pages/` is the layout of nearly every React tutorial and
therefore the default an assistant reaches for.

## Applies to

Every client, every file under `src/`.

## Examples

```
✅  features/orders/order-list.tsx
    features/orders/use-orders.ts

❌  components/orders/order-list.tsx
    hooks/use-orders.ts
    pages/orders.tsx
```

## Enforcement

**Review only.** Nothing prevents a root `components/` folder from appearing.

# State in React

## Rule

Keep client state in React context, one context per subject, living in the feature that owns it. Do not create a
single application context.

## Rationale

Context re-renders **every** consumer when its value changes. A context bundling theme, sidebar and current user makes
a theme toggle re-render the whole tree: invisible with three components, expensive when the screen grows, and never
an error.

Zustand was deliberately left out because TanStack Query owns server state and what remains is usually context-sized.
If a project accumulates real client state and contexts start multiplying or re-rendering too widely, Zustand is the
right answer again and installing it costs nothing. Context is not claimed to scale indefinitely.

## Applies to

Every context of every client.

## Examples

```
✅  features/theme/theme-context.tsx
❌  app-context.tsx                 // theme + sidebar + user
```

## Enforcement

**Review only.** That two contexts were not merged into one for tidiness.

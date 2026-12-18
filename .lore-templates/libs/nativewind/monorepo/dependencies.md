# NativeWind's dependencies in a workspace

## Rule

Declare `react-native-css-interop` in the mobile app, although no file of the app imports it.

Take Tailwind for the mobile app from the named catalog `tailwind3`, while the web apps take Tailwind 4 from the
default catalog. Remove the named catalog the day the stable NativeWind supports Tailwind 4.

## Rationale

NativeWind's Babel JSX runtime injects `react-native-css-interop` into the app's source, so the app imports it without
anyone writing the import; without the declaration the bundle fails to resolve it.

The stable NativeWind requires Tailwind 3 while the web uses Tailwind 4; refusing any exception would have made a
workspace holding both web and mobile impossible to generate.

## Applies to

The mobile app's `package.json`, and the catalogs of `pnpm-workspace.yaml`.

## Examples

```
✅  "tailwindcss": "catalog:tailwind3"          in apps/mobile
❌  "tailwindcss": "catalog:"                    in apps/mobile: Tailwind 4 breaks NativeWind
```

## Enforcement

**The bundler.** A mobile app without `react-native-css-interop` fails to bundle.

# An Expo app's tasks

## Rule

Run Metro at port 8081, kept in `METRO_PORT` in the mobile app's `.env`.

Start the mobile app on its own, with `pnpm mobile` in a terminal of its own, whenever you need its QR code, the URL a
device opens, or its keyboard shortcuts.

## Rationale

**Mobile gives up its terminal under `pnpm dev`.** Metro starts and serves, so an open simulator connects, but the QR
code, the URL a device opens and the keyboard shortcuts appear only when Expo owns the terminal.

## Applies to

The mobile app of a workspace, its `.env` and its `dev` script.

## Examples

```
✅  pnpm mobile                 mobile with its QR code and shortcuts
✅  pnpm dev                    every app; mobile without its QR code
❌  looking for the QR code in pnpm dev's output
```

## Enforcement

**Review only.** Nothing fails when the QR code is missing; it simply never appears.

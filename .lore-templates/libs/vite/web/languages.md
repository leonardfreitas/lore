# Languages in the Vite app

## Rule

Keep one URL for every language: the app is signed in to and never indexed. Keep the language chosen on this browser
in `localStorage`, and read the browser's own from `navigator.languages`.

`I18nProvider` wraps the app in `app.tsx`, sets `<html lang>` and has zod word its refusals in the language. The
switcher sits in the root layout.

## Rationale

A Vite app renders in the browser and is never indexed, so the language needs no address, and the browser keeps the
choice.

## Applies to

`src/i18n/`, `src/app.tsx`, `src/main.tsx`, the root layout, and `src/features/i18n/`.

## Examples

```
✅  /sign-in, in whichever language the person chose
❌  /pt-br/sign-in
```

## Enforcement

**Tests.** `test/i18n/language.spec.tsx` proves the choice, its keeping, and the account following it.

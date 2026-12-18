# Languages on the web

## Rule

Give a page a search engine reads one address per language, every language prefixed, the base included
(`/pt-br/sign-in`), with its `canonical` and its address in every language (`hreflang`), whole. A page only signed-in
people reach is never indexed, and needs none.

Keep one address for every language in an app no search engine reads.

Speak, where an address names no language, the one chosen on this browser; else, signed in, the account's; else the
first of the browser's own the project speaks; else the base. Set `<html lang>` to it.

Put the switcher on every page, before sign-in and after.

## Rationale

A page a search engine reads needs one address per language: the language in the URL is the only way a translation
can be indexed, linked to and shared as itself. Prefixing every language, the base too, gives every route the same
shape, so a language added later moves no address.

An app signed in to and never indexed would add a segment to every route and every link for no reader that needs it.
A choice made on a browser is kept there, and the account carries it to the other devices.

## Applies to

Every page, link and navigation of every web app, and its switcher.

## Examples

```
✅  /pt-br/pricing and /en/pricing, each naming the other           a public page
✅  /sign-in, in whichever language the person chose                an app never indexed
❌  /pricing for the base and /pt-br/pricing for the rest          the base moves when a language is added
```

## Enforcement

**Tests.** Each web app's `test/i18n/language.spec.tsx` proves switching, keeping the choice, and the account
following it.

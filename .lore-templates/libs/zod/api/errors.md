# Validation errors from Zod

## Rule

Build the `errors` member of a 400 from the issues `fastify-type-provider-zod` passes the error handler: each issue's
path joined with dots is the key, and Zod's message the value. An `unrecognized_keys` issue names each key it refused,
with the project's own message, `errors.unrecognizedKey`.

## Rationale

Zod already says, for each issue, which field and what was wrong with it. Passing that on keeps a client able to show
each message beside its field, nested ones included. Zod reports the unknown keys as one issue on their parent, so the
handler splits it into one entry per key, which is what a form needs.

## Applies to

The error handler, where a validation failure becomes a problem document.

## Examples

```
✅  "errors": { "address.city": ["Too small: expected string to have >=1 characters"], "role": ["Unrecognized key"] }
❌  "errors": { "body": ["address/city Too small…"] }
```

## Enforcement

**Tests.** `users.controller.spec.ts` proves the shape of a validation failure, an unknown key included.

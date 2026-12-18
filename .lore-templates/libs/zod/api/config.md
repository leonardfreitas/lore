# Configuration in Zod

## Rule

Validate the environment with the Zod schema in `src/infra/config/env.ts`. Convert a value that is not a string with
`z.coerce`. Do not add another configuration library.

Register the parsed value in the container under `ENV`, and inject it with the `Env` type, inferred from the schema.

## Rationale

Zod already validates every request, so the environment uses the same vocabulary. `Env` is inferred from the schema,
so a renamed variable breaks the build at every consumer.

## Applies to

`src/infra/config/env.ts` and every consumer of a setting.

## Examples

```
✅  SESSION_LIFETIME_DAYS: z.coerce.number().int().positive().default(30)
❌  SESSION_LIFETIME_DAYS: z.number()               every variable is a string: always invalid
```

## Enforcement

**Compiler.** `Env` follows the schema, so a consumer of a renamed or removed variable does not compile.

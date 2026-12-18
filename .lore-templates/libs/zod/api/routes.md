# Route schemas in Zod

## Rule

Write input schemas with `z.strictObject`, output schemas with `z.object`. Convert a query or path value that is not
a string with `z.coerce`, in the schema. Declare dates in an output schema as `z.date()`.

## Rationale

`z.strictObject` refuses an unknown field, which the base asks of every input; `z.object` lets the serializer drop
what the schema does not list, which the base asks of every output.

A query or path value is always a string on the wire, so `z.number()` refuses every request.

A date is `z.date()` because the entity holds a `Date` and Fastify writes it as ISO 8601. `z.iso.datetime()` and
`.transform()` both fail at runtime on a `Date`, with a 500.

## Applies to

Every schema under `src/domain/<module>/dto/` that a route or an MCP tool uses.

## Examples

```
✅  body: z.strictObject({ … })
❌  body: z.object({ … })               an unknown field passes, silently dropped

✅  page: z.coerce.number().int().min(1)
❌  page: z.number()                    always a string on the wire, always a 400

✅  createdAt: z.date()
❌  createdAt: z.iso.datetime()          a 500 on the Date the entity holds
```

## Enforcement

**Validation.** An unknown field is refused with 400, naming it.

**Review only.** That an input schema is strict.

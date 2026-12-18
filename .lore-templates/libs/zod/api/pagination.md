# Pagination in Zod

## Rule

Declare a list's query in the route's `querystring` schema, a `z.strictObject`:
`limit: z.coerce.number().int().min(1).max(100).default(20)` and `after: z.uuid().optional()`.

## Rationale

`z.coerce` turns the query string's text into a number, `max` refuses rather than clamps, and `z.strictObject`
refuses `page`, `sort` or `offset` with a 400 that names them.

## Applies to

The `querystring` schema of every list endpoint.

## Examples

```
✅  limit: z.coerce.number().int().min(1).max(100).default(20)
❌  limit: z.coerce.number().default(20)          no maximum: ?limit=1000000
```

## Enforcement

**Validation.** The schema refuses a `limit` out of bounds and an unknown parameter.

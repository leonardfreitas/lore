# Form schemas in Zod

## Rule

Keep a form's Zod schema in its feature, beside the component. Derive the request type from it with `z.infer` where
the shapes match. Where they differ, let the schema describe the **form** and write an explicit function that builds
the request.

## Rationale

Client types are written by hand and a form already carries a schema, so declaring both separately would be two
declarations of one fact. `z.infer` removes the second wherever the shapes agree, and the explicit transform keeps the
difference visible where they do not.

## Applies to

Every form, in every client.

## Examples

```
✅  const schema = z.object({ email: z.email() })
    type CreateUser = z.infer<typeof schema>
❌  const schema = z.object({ email: z.email() })
    type CreateUser = { email: string }
```

## Enforcement

**Compiler.** A type inferred from its schema cannot disagree with it.

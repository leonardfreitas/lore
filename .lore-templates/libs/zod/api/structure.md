# DTOs in Zod

## Rule

Write a DTO as a Zod schema, and export its type inferred from it with `z.infer`, in the same `<name>.dto.ts`.

## Rationale

The schema validates at runtime and the type follows it at compile time, so the two cannot drift: a field renamed in
the schema breaks every consumer of the type.

## Applies to

Every file under `src/domain/<module>/dto/`.

## Examples

```
✅  export const updateProfileSchema = z.strictObject({ displayName: z.string().min(1) })
    export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
❌  export interface UpdateProfileInput { displayName: string }      a type the validator does not know
```

## Enforcement

**Compiler.** A type inferred from its schema cannot disagree with it.

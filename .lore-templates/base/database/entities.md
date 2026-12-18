# Entities

## Rule

Write an entity as a plain class in the domain, with its data and its behaviour. Map it to the database in the
infrastructure, so the entity imports nothing from the ORM, and nothing else the domain's allowed list does not name.

## Rationale

The class is the domain's, so a use case and its test work with it without a database. The mapping is the
infrastructure's, so the ORM's metadata never reaches the domain, and replacing the ORM changes the mapping and not
the product's rules.

## Applies to

Every entity, and every file that maps one.

## Examples

```
✅  class Profile { … }                        no ORM import
❌  class Profile extends ProfileSchema.class   the mapping leaks into the domain
```

## Enforcement

**Lint.** The API's `biome.jsonc` refuses, in `src/domain/`, any import its allowed list does not name.

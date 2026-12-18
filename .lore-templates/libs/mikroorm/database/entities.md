# Entities in MikroORM

## Rule

Write an entity as a plain class in `src/domain/<module>/entities/<name>.entity.ts`. Map it in
`src/infra/database/mikroorm/entities/<name>.schema.ts` with `new EntitySchema({ class })`, and list the schema in
`mikro-orm.factory.ts`.

Import nothing from the ORM in an entity, except `Ref`, `ref` and `Collection` from `@mikro-orm/core` for a relation.
Declare a to-one relation as `Ref<T>` and a to-many one as `Collection<T>`.

Keep the default `UnderscoreNamingStrategy`, which gives singular, snake_case names. Do not configure a naming strategy
and do not set `tableName`.

Let `id` be `uuid` with `defaultRaw: 'uuidv7()'`. Let both timestamps be `datetime`, which is `timestamptz`, maintained
by `onCreate` and `onUpdate`. Write `type: 'text'` for text, never `'string'`, which is `varchar(255)`.

## Rationale

Hydration does not call the constructor, so a class can require its essential fields in the constructor and still be
loaded from a row.

`Ref` and `Collection` are the exception because they carry the one compile-time guarantee here: an unpopulated
relation has no `$` on its type, so an N+1 does not compile. They also let an aggregate, an order and its items, be
written by one flush. Nothing else from the ORM is worth that exception, and the domain's allowed list names only them.

## Applies to

Every file under `domain/<module>/entities/` and `infra/database/mikroorm/entities/`.

## Examples

```
✅  customer: Ref<Customer>      items = new Collection<OrderItem>(this)
❌  customer: Customer           an unpopulated relation looks loaded

✅  displayName: { type: 'text' }
❌  displayName: { type: 'string' }            varchar(255)
```

## Enforcement

**Compiler.** Reading `$` on an unpopulated relation does not typecheck.

**Lint.** `@mikro-orm/core` is allowed in the domain for `Ref`, `ref` and `Collection` only.

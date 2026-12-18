# Columns in Postgres

## Rule

Map types as follows: money is `numeric`, text is `text`, JSON is `jsonb`, an instant is `timestamptz`, a calendar date
is `date`, a time of day is `text` in `HH:MM` with a CHECK constraint, and an enum is `text` with a CHECK constraint.
Never `float` for money, never `varchar(255)`, never `json`, never a native Postgres enum.

Generate `id` with `uuidv7()`, which Postgres 18 brings.

Declare an index on the referencing column of every foreign key.

Quote `user` in hand-written SQL.

## Rationale

`text` performs identically to `varchar(n)` in Postgres while adding no limit that hurts to change. `jsonb` because
`json` cannot be indexed. A CHECK rather than a native enum because removing or reordering a native enum value requires
recreating the type.

**Postgres does not index the referencing side of a foreign key**, so `order.customer_id` has no index unless someone
declares it: the most commonly forgotten index there is.

`user` is a reserved word in Postgres: `SELECT * FROM user` returns the session user and does not error.

## Applies to

Every column and every hand-written query.

## Examples

```
✅  amount numeric
❌  amount double precision

✅  status text CHECK (status IN ('open', 'paid'))
❌  CREATE TYPE status AS ENUM ('open', 'paid')
```

## Enforcement

**Migration review.** Each type shows up in a migration's SQL.

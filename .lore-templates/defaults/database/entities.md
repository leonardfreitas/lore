# Table defaults

## Rule

Give every table `id`, `created_at` and `updated_at`. Let the database generate `id` as a UUID v7, and keep both
timestamps as instants, maintained on every write.

Name a table in the singular, after the class, and its columns in snake_case.

Store an instant in UTC, as an instant. Store a calendar date, such as a birth date, as a date, and a time of day as
`HH:MM`, since neither is an instant. Compute a day's boundaries, *today*, a filter by day, a job at 3 a.m., in a named
time zone: the business's, from the config, or the user's. Never the server's.

Store money as an exact decimal, never as a floating-point number.

Index every foreign key column, and every column used to fetch a single row. Add any other index on measurement, not on
suspicion.

Restrict the deletion of a row another row refers to. Cascade only where the child cannot exist without its parent, and
say so where you do. Delete for real: add `deleted_at` only with a stated reason, such as an audit, a recovery the user
sees, or a legal retention.
<!-- lore:multi-tenant -->

Give every tenant-scoped table a `tenant_id`, indexed.
<!-- lore:end-multi-tenant -->

## Rationale

Ids from the database are time-ordered without the application coordinating them, which is also what makes them a
cursor (`defaults/api/pagination.md`).

snake_case is not a style choice: databases fold an unquoted identifier to lower case, so a camelCase column must be
quoted in every hand-written query, forever.

An instant happened at one moment everywhere, so it is stored in UTC. A birth date did not: kept as an instant at
midnight UTC, it shows the day before in Brazil. A time of day, *every day at 8:00*, is a wall-clock value a time zone
would shift. The same holds for a day's boundaries, and the server's time zone is an accident of where it runs.

Floating point does not represent 0.10 exactly, and the error accumulates across a sum.

Restricting matters because deletes are real here. Cascading by default would remove a customer's orders, invoices and
payments in one transaction and return success. Restricting makes that fail and forces the decision into code.

## Applies to

Every table, and every value with a date, a time or an amount of money in it.

## Examples

```
✅  class User {}      → table user, column created_at
❌  class User {}      → table users, column createdAt

✅  a birth date stored as a date
❌  a birth date stored as midnight UTC          the day before in Brazil

✅  today in the business's time zone, from the config
❌  new Date().setHours(0, 0, 0, 0)            the server's midnight

✅  ON DELETE RESTRICT
❌  ON DELETE CASCADE        on customer → order
```

## Enforcement

**Migration review.** Each rule here shows up as SQL in a migration, the one place a human reads the schema as text.

**Review only.** That a new table carries the structural columns, that a foreign key got its index, and that each
cascade was deliberate.

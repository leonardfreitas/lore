# Database tests on Postgres

## Rule

Start one Postgres container per test run with Testcontainers, and give each Vitest worker its own database inside it.

Empty every table in one `TRUNCATE` statement listing them all.

## Rationale

A real Postgres is not optional here: `uuidv7()` does not exist in a fake one, and the default that generates every
primary key would have to be stubbed away.

With `ON DELETE RESTRICT` on every foreign key, truncating a parent table alone fails while children exist. One
statement listing every table succeeds, and Postgres's error message does not suggest it.

## Applies to

`test/support/global-setup.ts` and `test/support/setup.ts`.

## Examples

```
✅  TRUNCATE "user", organization, invoice
❌  TRUNCATE "user"        fails: invoice still references it
```

## Enforcement

**Structural.** A worker reaches only its own database, by its URL.

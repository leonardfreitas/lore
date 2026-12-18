# Database tests with MikroORM

## Rule

Run the migrations with `orm.migrator.up()` once per worker database, before the first test.

Read the tables to empty from the ORM's metadata, `orm.getMetadata().getAll()`, and empty them all in one `TRUNCATE`.

## Rationale

The list comes from the metadata so that a new entity is emptied without anyone remembering to add it. Read it as the
`Map` it is: `Object.values()` on it is empty, and a suite once passed for months emptying nothing, saved only by a
cascade from tables it no longer had.

## Applies to

`test/support/setup.ts`.

## Examples

```
✅  [...orm.getMetadata().getAll().values()]
❌  Object.values(orm.getMetadata().getAll())     always empty
```

## Enforcement

**The suite itself.** A test that leaves a row behind fails the next one that counts rows.

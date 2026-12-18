# Migration defaults

## Rule

Delete a generated `down`. Undoing a schema change is a new migration going forward.

Keep DDL and data apart. A migration performs DDL only. Filling existing rows is a separate task, run in batches
outside the deploy path, and written so it survives running twice.

## Rationale

A `down` lies. Reversing a migration that dropped a column recreates it empty: the command succeeds, the schema
returns, the data does not. And because migrations stay compatible with the previous release, rolling back the
application never required rolling back the schema.

DDL is fast and locks; a backfill is slow and does not need to. Together, the slow one inherits the lock and the deploy
waits on it.

## Applies to

Every migration, and every task that fills rows.

## Examples

```
✅  migration:  ALTER TABLE order ADD COLUMN status text
    task:       UPDATE order SET status = 'open' WHERE status IS NULL  -- batched
❌  migration:  ALTER TABLE order ADD COLUMN status text NOT NULL DEFAULT 'open'
```

## Enforcement

**Review only.** That a backfill did not get folded into a migration. A 200-line migration is the signal that the
reading became a skim, and it is usually two migrations mixed together.

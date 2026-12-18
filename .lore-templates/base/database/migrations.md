# Migrations

## Rule

Make every migration compatible with the **previous** release. Removing a column is two deployments: one that stops
using it, one that removes it. Add a column that existing rows must eventually carry as nullable first; it becomes
`NOT NULL` in a third deployment, after the existing rows are filled.

Run migrations as a separate pipeline step, before the new version is deployed. Never at application start, and never
by hand.

Treat a generated migration as a draft: read and edit it before committing.

## Rationale

During a rolling deploy the previous version is still running against the new schema, so a migration that removes
something the old code reads breaks production before the new version finishes arriving. Kept compatible, rolling back
the application never requires rolling back the schema.

Running at start would race every replica against the others and put each one into a restart loop when a migration
fails. It would also mean **the process serving requests holds DDL permission**, so any injection or compromise could
drop a table. A separate step lets the deploy use a privileged user for a moment while the application runs as one
that only reads and writes rows.

A generator does not see a rename. It sees one column gone and another appeared, and emits a drop and an add: correct
against the diff and wrong against the intent, with no tool able to tell the difference.

## Applies to

Every migration, and the deploy pipeline.

## Examples

A rename, after editing the generated draft:

```
✅  ALTER TABLE invoice RENAME COLUMN total TO amount
❌  ALTER TABLE invoice DROP COLUMN total;
    ALTER TABLE invoice ADD COLUMN amount numeric
```

## Enforcement

**Pipeline.** Migrations run in their own step, so the application cannot apply them and does not hold the permission
to.

**Review only, and it carries most of the weight here:** that the generated SQL was read, and that nothing in it is
destructive against the previous release.

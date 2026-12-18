# Testing against the database

## Rule

Test a repository adapter against the real database, never against a mock of the database or of the ORM. Give each
test run a database of its own, and each worker running in parallel its own inside it. Never point a test at a shared
or long-lived database.

## Rationale

A mock of the database tests what its author believed the database does. The defaults, constraints and locks the
schema relies on exist only in the real one.

Workers in parallel share nothing they can see: one worker cleaning a table while another reads it makes a test fail
now and then, and people re-run until it passes, which is worse than failing honestly. A database per worker keeps the
parallelism and makes the isolation real.

## Applies to

Every test that touches the database. The rest of testing is in `base/core/testing.md` and `defaults/core/testing.md`.

## Examples

```
✅  a repository's test against the run's own database
❌  a mocked EntityManager or query client
❌  a test pointed at the development database
```

## Enforcement

**Structural.** A worker cannot see another worker's data, because it cannot reach another worker's database.

**Review only.** That no test mocks the database or the ORM.

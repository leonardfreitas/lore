# Transaction defaults

## Rule

Leave the isolation level at READ COMMITTED. Where an invariant depends on reading a row and then deciding, lock the row
(`base/database/transactions.md`). Do not raise the isolation level.

Do not retry a failed transaction. Fix the lock ordering instead.

## Rationale

READ COMMITTED does not prevent read-decide-write, and a lock on that row is the local, visible fix: the second
transaction waits instead of aborting, so it needs no retry. A higher isolation level aborts transactions instead, and
every one of them then needs a retry.

A deadlock is an ordering bug, and retrying hides it. A retry also repeats whatever side effects already happened
outside the database.

## Applies to

Every transaction.

## Examples

```
✅  lock the account's row, then decide
❌  SET TRANSACTION ISOLATION LEVEL SERIALIZABLE, and retry on failure
```

## Enforcement

**Review only.** That nobody raised the isolation level or added a retry.

# Transactions in MikroORM

## Rule

Open a transaction with `await this.transactions.run(async () => …)`, the `TransactionManager` port, whose adapter
`MikroOrmTransactionManager` calls `em.transactional`.

Implement a port method that locks, such as `findByIdForUpdate`, with `lockMode: LockMode.PESSIMISTIC_WRITE`, inside
a transaction. Add `refresh: true` where this request may already have loaded the row.

## Rationale

Inside `em.transactional` the global `EntityManager` resolves to the transaction's fork, which is why repositories
need nothing passed to them: one fork per request through `RequestContext`, and the transaction's own inside it.

`refresh` reads the row again under the lock, so a decision is made on what the database holds after the wait, not on
what this request had loaded before it.

## Applies to

`MikroOrmTransactionManager`, and every repository method that locks.

## Examples

```
✅  await this.transactions.run(async () => { … })
❌  await em.begin(); … await em.commit()

✅  em.findOne(Account, { id }, { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true })
❌  em.findOne(Account, { id })                    then decide on a stale balance
```

## Enforcement

**Tests.** The template proves that a failed write inside `run()` rolls back the one before it.

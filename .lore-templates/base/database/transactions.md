# Transactions

## Rule

Open a transaction only where more than one write must succeed or fail together, in the use case, through a port the
domain defines. Every repository called inside joins it. Never write `begin`, `commit` or `rollback` by hand.

Keep every network call outside the transaction: an email, a payment gateway, any HTTP request.

Publish after the commit: write the state, and only then emit the event, send the message or the command. Give every
input that can arrive twice an idempotency key, or use its natural key, under a unique index, partial where only one
state has to be unique, and ignore a repeat without an error.

Where an invariant depends on reading a row and then deciding, lock the row, through a port method that says so:
`findByIdForUpdate`.

## Rationale

The boundary is the use case's decision, because only the use case knows which writes belong together; the port keeps
that decision in the domain without importing the ORM.

A network call inside a transaction holds its locks for as long as the other side takes: a five-second timeout at an
email provider becomes five seconds of row locks, and under concurrency a queue, and the queue an outage.

An event published before the commit announces what a rollback can undo, and whoever receives it acts on a state that
never existed. The network repeats: a client that saw no answer sends again, and a queue delivers again. Only the index
makes the second time harmless, because checking before inserting has the same race as read-decide-write.

Two requests that read the same balance both find it sufficient, and both write: nothing fails. The lock makes the
second wait, and the method's name makes the lock visible in the use case.

## Applies to

Every use case that writes more than once, and the adapter behind the transaction port.

## Examples

```
✅  await this.transactions.run(async () => { … })
    await this.mailer.send(…)
❌  await this.transactions.run(async () => { … ; await this.mailer.send(…) })

✅  const account = await this.accounts.findByIdForUpdate(id)
❌  const account = await this.accounts.findById(id)     two requests both pass the check

✅  await this.transactions.run(async () => { … })
    this.events.publish(…)
❌  this.events.publish(…)                               before the write that a rollback undoes

✅  unique (client_id, idempotency_key)
❌  if (!(await this.messages.findByKey(key))) …        two deliveries both pass the check
```

## Enforcement

**Tests.** The template proves that a failed write inside a transaction rolls back the one before it.

**Review only, and one line of it matters more than anything else here:** that a read-decide-write sequence locks the
row. Nothing detects a missing lock, and no transaction errors when a balance goes negative. Also review that no
network call sits inside a transaction, and that nothing is published before the commit.

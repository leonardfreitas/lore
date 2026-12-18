# Testing

## Rule

**Do not mock the database, and do not mock a library's class.** Test a use case against a fake of its port: a class
of ours that implements the port's interface. Test an adapter against the real service it speaks to: a repository
against the real database. Test a route through the real application.

Assert behaviour, not execution. A test that calls a function without asserting anything is not a test.

## Rationale

**A fake of our port is not a mock of the database.** The port is an interface we wrote, the fake implements it, and
the compiler keeps the two in step; the use case under test has no idea a database exists. Mocking an ORM's entity
manager would mean imitating its identity map, unit of work and flush: the hardest thing in a suite to write and the
least trustworthy. Each time that imitation is wrong, the test passes and production does not, and **a test that
passes for the wrong reason is worse than no test, because it grants permission not to look.** So the SQL is proved
where it lives, in the adapter, against the real database.

That also dissolves the *unit or integration* argument every project has and nobody wins: the answer is mechanical.
A use case gets a fake, an adapter gets the real service, a route gets both through the real application.

## Applies to

Every test, in every type.

## Examples

```
✅  new UpdateProfileUseCase(new InMemoryProfileRepository())      a use case: our fake
✅  a repository adapter, against the real Postgres
❌  new UpdateProfileUseCase({ findByUserId: vi.fn(), save: vi.fn() })
❌  const em = { findOne: vi.fn(), flush: vi.fn() }

✅  expect(await activate.execute(id)).toMatchObject({ status: 'active' })
❌  await activate.execute(id)                 // covers the line, checks nothing
```

## Enforcement

**Compiler.** A fake implements the port's interface, so a port that changes breaks every fake that no longer
matches.

**Review only.** That a test asserts something, that a new module arrived with tests at all, and that nobody
introduced a mock of a library's class.

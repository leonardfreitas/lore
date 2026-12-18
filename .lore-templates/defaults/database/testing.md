# Database test defaults

## Rule

Build the test schema by running the migrations, once per worker database. Do not generate it from the entities.

Empty every table between tests, in one statement listing them all. Do not wrap a test in a transaction and roll it
back.

Create test data with a factory per entity: a function returning a valid row from defaults and accepting overrides. Do
not keep a shared fixture file. Pass a factory only what the scenario depends on, and let everything else come from its
defaults.

## Rationale

Migrations are edited by hand, so what they produce can diverge from what the entities describe. A schema built from
the entities would hide exactly that divergence: the suite would run against a schema that exists nowhere while
production runs against another. Running the migrations makes a wrong one fail a test instead of a deploy.

The code under test opens its own transactions. A test already inside one turns them into savepoints, which behave
differently, and a commit is never exercised.

A fixture grows until a test depends on user number twelve having a particular plan, and then neither can change
alone. A factory call states what the scenario needs and leaves the rest implied.

## Applies to

Every test that touches the database.

## Examples

```
✅  const u = await makeUser({ plan: 'trial' })
❌  const u = fixtures.users[12]
```

## Enforcement

**The suite itself.** A wrong migration fails a test.

**Review only.** That a test asserts against data it created, rather than against whatever happened to be there.

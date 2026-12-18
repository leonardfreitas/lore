# Test defaults

## Rule

Put every test under `test/`, at the path of the file it tests with `src/` replaced by `test/`, named `*.spec.ts`.
Put what tests share (setup, factories, fakes, a fake transport) under `test/support/`, and the fakes of the API's
ports in `test/support/fakes/`. Import code with `@/` and support with `@test/`, never with a relative path.

**In a client, replace the network through the injected transport**: pass a fake `fetch` to `createClient`. Do not
add a request-mocking library. Test a component that shows an error by rendering it and asserting **where** the error
appears.

Measure coverage and report it. Do not block a merge on a coverage threshold.

## Rationale

`src/` holds only what ships, so a folder of product code reads as the product, and everything that exists only to
test it lives in one tree with its setup and fakes beside it. Mirroring `src/` keeps finding a test mechanical: the
path is the file's own. The aliases keep an import independent of how deep a test sits, so moving a test never breaks
one.

**What it costs:** a mirrored tree has to move when the code moves. A test left behind still passes, as an orphan
whose path no longer matches any file, and nothing reports it. Moving a file means moving its test in the same
change.

A client has no database, and a `web` generated `alone` has no API beside it to test against. The transport is
already a parameter (the integration layer takes it from the app) so a fake `fetch` needs no library and imitates
nothing internal. **What it costs:** the fake responses are written by hand and can drift from what the API really
returns, unnoticed. That is the same cost already accepted for hand-written contract types. The rules worth testing
in a client are the silent ones: an `errors` map reaching the right field, and an authentication error becoming a
form-level message.

A coverage threshold turns a proxy into a target. Whoever is below writes tests to raise the number rather than to
check anything; whoever is above stops thinking. With no database mocks a test costs more to write, which pushes even
harder towards the cheap way of raising coverage: the test that asserts nothing. Measuring without a threshold still
answers the useful question, which is *where is there nothing at all*.

## Applies to

Every type. Anything specific to running tests against a database (containers, isolation between tests, factories)
belongs to the database area, not here.

## Examples

```
✅  src/features/orders/order-list.tsx
    test/features/orders/order-list.spec.tsx
❌  src/features/orders/order-list.spec.tsx       beside the file
❌  test/order-list.spec.tsx                      not at the file's path

✅  import { renderApp } from '@test/support/render-app'
❌  import { renderApp } from '../../support/render-app'
```

## Enforcement

**Configuration.** Each runner collects only `test/**`. That also means a spec written beside its file under `src/`
is never run, and nothing says so.

**Review only.** That no spec sits under `src/`, and that a moved file took its test along.

**The known gap:** with no threshold, coverage can fall and CI stays green. Review is the only defence, and review
tires. If a floor is ever added, the honest form is on the diff (new code arrives tested) rather than an average the
existing code sustains.

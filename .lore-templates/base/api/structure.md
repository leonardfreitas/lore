# Structure

## Rule

Split `src/` into two layers. `src/domain` holds what the product is: entities, ports, use cases, DTOs and errors.
`src/infra` holds how it runs: configuration, authentication, the adapters, the HTTP edge and the dependency
container.

**Import nothing from `src/infra`, from the ORM, from the HTTP framework or from any infrastructure inside
`src/domain`.** The domain imports only itself and the few libraries the defaults allow
(`defaults/api/structure.md`).

Put everything outside the process behind a port the domain defines: the database, mail, texts, a provider, a clock
worth faking. Write its adapter under `src/infra`.

Write a use case as one class with one `execute()` method, which does one thing. An edge (a route, an MCP tool, a
job) only calls one use case.

Create one module per subject under `src/domain`: `users`, `orders`, `invoices`. Reach another module only through
its use cases. A module's ports are its own; no other module uses them.

Two modules never depend on each other in both directions, and neither do two use cases. When they appear to, move
the common part into a third module named for what it does.

## Rationale

The layers exist so the rules can be read and tested without a database or a server. A use case receives its ports
through the constructor, so its test hands it an in-memory fake; nothing about Postgres or the HTTP framework is
needed to prove a rule of the product.

One class per use case keeps each constructor to what that case needs. A service per module accumulates the
dependencies of every case in one constructor and grows without a limit. An edge that calls one use case and nothing
else keeps every rule of the product in the domain, where every edge reaches it.

Reaching another module through its use cases means the module that owns an entity is the only one that writes it,
so its rules cannot be bypassed from outside. A cycle is a design already in a loop, and every way of resolving one
at runtime is a patch over it.

**What this costs:** a module that is large and still one thing gets many files, one per use case.

## Applies to

Every file under `src/` of the API. The rules about reaching across modules apply wherever one module's code refers
to another's.

## Examples

```
✅  src/domain/orders/use-cases/create-order.use-case.ts   imports @/domain/…
❌  src/domain/orders/use-cases/create-order.use-case.ts   imports @mikro-orm/core

✅  constructor(private readonly findProfile: FindProfileUseCase) {}
❌  constructor(@inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository) {}   from orders

✅  domain/users/use-cases/update-profile.use-case.ts       one action, one class
❌  domain/users/users.service.ts                           every case in one class
```

## Enforcement

**Lint.** A check refuses any import in `src/domain/` that the defaults do not allow
(`libs/biome/api/structure.md`).

**Review only.** That a module maps to a subject, that another module is reached through its use cases, that an edge
calls one use case, and that no cycle has formed.

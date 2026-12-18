# Queries

## Rule

Query the database only inside a repository adapter, in the infrastructure. Give its port, in the domain, one method
per question the domain asks, named for it: `findByUserId`, not a generic `find` taking a filter.

Return from a repository what its module owns. Only the use cases of the module that owns an entity change it.

## Rationale

The adapter is the only file that knows the database, so a use case reads as the product's rule and its test replaces
the adapter with a fake. A method per question keeps the port honest: a generic filter would leak the ORM's query
language into the domain, and the fake would have to reimplement it.

Ownership keeps the rules of an entity in one module: a change made elsewhere bypasses them.

## Applies to

Every repository adapter and every port.

## Examples

```
✅  findByUserId(userId: string): Promise<Profile | null>
❌  find(filter: FilterQuery<Profile>)            the ORM's language in the domain
```

## Enforcement

**Lint.** The domain cannot import the ORM, so a port cannot take its query language.

**Review only.** That queries stay in the adapters, and that nothing outside the owning module's use cases changes an
entity.

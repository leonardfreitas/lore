# Queries in MikroORM

## Rule

Write a repository adapter in `src/infra/database/mikroorm/repositories/`. It injects the `EntityManager`; read with
`em.find` and `em.findOne`, write with `em.persist` and `em.flush`. Do not use MikroORM's `EntityRepository`: the port
is ours.

State `populate` on every read that needs a relation, and reach a relation only through `$`.

Reach for the QueryBuilder only where the operation does not exist in `em.find`: aggregation, window functions, CTEs,
upserts. Reach for raw SQL only where the QueryBuilder cannot express it either. Write one comment line saying why, at
each step down. In a multi-tenant project, call `qb.applyFilters()` on every QueryBuilder query and write the tenant's
condition in every raw query.

Return the managed entity from the repository.

## Rationale

`EntityRepository` would be a second repository beside ours, with the same name and a different contract.

`Ref` and `$` turn N+1 from a review item into a compile error, because `Loaded<Entity, Hints>` tracks what was
populated. N+1 is the most silent database defect there is: the page works and merely gets slower as the list grows.

The comment on a lower-level query exists because a year later nobody can tell whether it is there because it was
needed or because the author did not know how to express it otherwise.

An entity from `em.find` is managed, so changing it and flushing writes it with no `persist` call: the Unit of Work,
accepted deliberately. The ownership rule of the base keeps a change made for display from becoming a write when
something downstream flushes.

## Applies to

Every repository adapter.

## Examples

```
✅  em.findOne(Order, id, { populate: ['customer'] })   then order.customer.$.name
❌  em.findOne(Order, id)                               then order.customer.$.name: does not compile

✅  // QueryBuilder: needs a window function, which em.find cannot express
❌  (no comment)
```

## Enforcement

**Compiler.** Reading `$` on an unpopulated relation does not typecheck.

**Review only.** That each step down the query ladder carries its reason.

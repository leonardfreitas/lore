# Authorization

## Rule

Answer a resource the user cannot see as if it did not exist: `not_found`, 404. Answer `forbidden`, 403, only
when the user can see the resource and cannot do what they asked with it.

Where the project has roles, check a permission, never the name of a role. Keep the map from each role to its
permissions in one place.
<!-- lore:multi-tenant -->

Take the active tenant from the session, never from anything the client sends: not a header, not a parameter, not the
host it called.
<!-- lore:end-multi-tenant -->

## Rationale

A 403 for another owner's id confirms that the id exists, which is already information: whoever walks through
ids learns which ones are real. A 404 is the answer an id that never existed gets, so it tells nothing.

A check on a role's name spreads the policy across the code. A new role means changing every such check, and the
one that is missed becomes an access bug. A permission names the action, and the map decides who has it.
<!-- lore:multi-tenant -->

A tenant the client sends is safe only while every route checks it, and the one route that forgets hands another
tenant's data to anyone who asks, working as well for them as for someone entitled. The tenant belongs to who signed
in, not to how they asked.
<!-- lore:end-multi-tenant -->

## Applies to

Every use case that reads or changes a resource that belongs to someone: a user, a tenant, a group.

## Examples

```
Another owner's invoice:
✅  404 not_found
❌  403 forbidden                            confirms that the id exists

An invoice the user can see, whose approval needs a permission they lack:
✅  403 forbidden

✅  requirePermission('invoice:approve')
❌  if (!user.roles.includes('admin'))
```
<!-- lore:multi-tenant -->

```
✅  the tenant the session holds
❌  req.headers['x-tenant-id']
```
<!-- lore:end-multi-tenant -->

## Enforcement

**Review only.** That a resource the user cannot see answers 404, and that no check names a role.
<!-- lore:multi-tenant -->
That no route reads a tenant from the request.
<!-- lore:end-multi-tenant -->

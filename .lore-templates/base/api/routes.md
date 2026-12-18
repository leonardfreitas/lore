# Routes

## Rule

A route's handler reads the request, calls one use case and returns its result. Nothing else happens in a handler.

**Validate every input at the edge, and refuse a field the schema does not know.** Declare the shape of every
output: only the fields the output schema lists leave, and an entity never leaves whole.

Write one output schema per shape the API exposes, and use it in every route and every MCP tool that returns that
shape. Write another only when the shape differs.

## Rationale

A handler that decides something holds a rule of the product outside the domain, where a second edge, an MCP tool or a
job, does not reach it.

Refusing an unknown field is what makes it visible. Stripping it silently answers 200 to a client that sent
`role: "admin"`, which looks like success and hides the honest bug and the malicious attempt equally.

On the way out the opposite is wanted: the schema is the list of what may leave. It is written once per shape,
because three schemas over one entity would each have to remember to leave out `tenant_id`, and so would the fourth
someone adds later. A route with no output schema publishes every column.

## Applies to

Every route, every MCP tool, and every schema under `src/domain/<module>/dto/`.

## Examples

```
✅  async (request) => app.container.resolve(FindProfileUseCase).execute(currentUser(request).id)
❌  async (request) => {
      const profile = await app.container.resolve(FindProfileUseCase).execute(id)
      if (profile.plan === 'trial' && profile.createdAt < cutoff) profile.plan = 'expired'
      return profile
    }

✅  { "displayName": "Ana", "role": "admin" }   → 400, role: Unrecognized key
❌  { "displayName": "Ana", "role": "admin" }   → 200, role silently dropped
```

## Enforcement

**Boot.** The application refuses to start with a versioned route that declares no output schema
(`libs/fastify/api/routes.md`).

**Review only.** The thinness of a handler, and (most importantly) whether a new sensitive column has stayed out of
the output schema. The schema lists what leaves, so a field is only published when somebody adds it to that list.

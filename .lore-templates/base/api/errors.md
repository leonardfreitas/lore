# Errors

## Rule

Throw from the domain a class of its own for each failure, extending `DomainError`, in `domain/<module>/errors/`.
Give it a `kind` from a closed set and a `message` written for the client.

Translate a `kind` to the protocol's answer in one place only, at the edge. Throw an error of the protocol only from
the edge, for a condition that exists only there, such as a missing session. A handler never answers an error itself.

Answer anything unexpected with a generic error carrying nothing from it, in every environment, and send the error
itself to the log. Give every request an id, return it on every answer, and log it on every line of that request.

## Rationale

The domain says what went wrong and never how HTTP says it. A `kind` is a fact about the failure, *there is no such
profile*, which holds for an MCP tool as much as for a route; the status is HTTP's translation of it, and lives with
HTTP. A closed set keeps the translation total.

One place builds every error answer because otherwise the least predictable failures get the least predictable shape.

An unexpected error says nothing because its message carries whatever was nearby: a file path, a fragment of SQL,
sometimes a connection string. It says the same thing in every environment because the error path is the least tested
code in the system and does not need two versions of itself. That silence is only supportable because the request id
makes it findable.

## Applies to

Every error class under `src/domain/`, every route, and `src/infra/http/errors/`.

## Examples

```
✅  class ProfileNotFoundError extends DomainError { readonly kind = 'not_found' }
❌  class ProfileNotFoundError extends DomainError { readonly status = 404 }
❌  throw new HttpError(404, 'Profile not found')          from a use case
```

## Enforcement

**Typecheck.** The translation is a `Record` over the kinds: a `kind` without an answer does not compile.

**Review only.** That the domain throws `DomainError` and never `HttpError`, that a handler throws rather than
answering an error itself, and that no `message` quotes something internal.

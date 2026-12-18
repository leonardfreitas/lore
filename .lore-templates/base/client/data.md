# Data

## Rule

Speak to the API through one contract, kept in one place: every URL, every request and response type, and every
error the API answers. No component builds a URL or calls `fetch` itself.

Turn every error the API answers into one error type, which carries what the API said and the request's id. No
component reads a raw error body.
<!-- lore:multi-tenant -->

Never send the tenant to the API, as a header or a parameter: the API takes it from the session.
<!-- lore:end-multi-tenant -->

## Rationale

The contract mirrors the API: every wire shape in one place, so a renamed field has one file to fix, and the next
screen calls what the last one did instead of writing its own request.

One error type keeps the API's error shape in a single file instead of in every component that shows an error. It
also puts the request id on every failure without anyone asking, which is what makes an unexpected error that reveals
nothing supportable: the person opening a ticket arrives with the id that finds the log line.

## Applies to

Every client, for every call to the API.

## Examples

```
✅  api.get<Profile>('/users/me')                   through the contract
❌  fetch(`${API_URL}/api/v1/users/me`)            in a component

✅  catch (e: ApiError) { toast(e.title, e.requestId) }
❌  catch (e) { const body = await e.response.json(); body['errors'] }
```

## Enforcement

**Structural.** The error is parsed in one place, so no component can depend on the wire format.

**Review only.** That no component reaches the API around the contract.

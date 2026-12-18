# Error defaults

## Rule

Use these kinds, and answer each with its status:

| `kind` | Status |
|---|---|
| `not_found` | 404 |
| `conflict` | 409 |
| `invalid` | 422 |
| `forbidden` | 403 |
| `unauthorized` | 401 |
| `throttled` | 429 |

Respond with `application/problem+json` per RFC 9457: `type`, `title`, `status`, `detail`, `instance`, plus
`requestId`. The error's `message` becomes the `detail`.

Answer a request the schema refuses with 400, and carry the fields in an `errors` extension member keyed by field
name, with a dotted key for a nested field. A field the schema does not know is named with the message
*Unrecognized key*, in the project's messages.

Answer anything else with a 500 whose `detail` is *An unexpected error occurred.*, and send the error to error
reporting too, once it is installed.

Take the request id from an inbound `X-Request-Id`, or generate one, and return it in `X-Request-Id`.

## Rationale

`invalid` is 422 rather than 400 so that a client can tell the two refusals apart without reading text: 400 means the
request had the wrong shape and says which fields, 422 means the shape was right and a rule of the product refused it.

Once a single shape is being written, a documented standard costs exactly what a bespoke one costs, and clients,
libraries and assistants already know it.

## Applies to

Every error answer of the API.

## Examples

```
✅  { "type": "about:blank", "title": "Bad Request", "status": 400, "detail": "Validation failed",
      "errors": { "displayName": ["Too small: expected string to have >=1 characters"],
                  "role": ["Unrecognized key"] },
      "requestId": "0199…" }

❌  { "statusCode": 400, "code": "FST_ERR_VALIDATION", "message": "body/displayName Too small…" }

✅  { "type": "about:blank", "title": "Internal Server Error", "status": 500,
      "detail": "An unexpected error occurred.", "requestId": "0199…" }

❌  { "status": 500, "detail": "null value in column \"tenant_id\" of relation \"orders\"" }
```

## Enforcement

**Typecheck.** The status table is a `Record<DomainErrorKind, number>`.

**Review only.** That a new kind was not added where an existing one says the same.

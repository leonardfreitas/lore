# Logging

## Rule

Never log a request or response body, a secret, or a whole object whose contents you do not know. Redact the headers
that carry credentials: `authorization`, `cookie` and `set-cookie`.

## Rationale

A body on an authentication route is the password, and a header is the session. A log has more readers than the
database, keeps longer, and is copied to services outside the perimeter. Redaction covers the paths it names, so an
object logged whole carries whatever it holds past it.

## Applies to

Every file that logs.

## Examples

```
✅  request.log.info({ userId: user.id }, 'subscription activated')
❌  request.log.info({ user }, 'subscription activated')      whatever user carries goes too
```

## Enforcement

**Configuration.** The redacted headers are set once, when the application is built.

**Review only.** That no one logs a whole object whose contents are unknown. Access to the logs is a security
boundary: an unhandled error is sent there in full.

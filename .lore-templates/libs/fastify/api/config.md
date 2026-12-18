# Configuration in Fastify

## Rule

Pass `TRUST_PROXY` to Fastify's `trustProxy`, parsed by the schema into `false`, `true`, or a list of IPs and CIDRs.
The schema refuses a hop count, which Fastify would also accept.

## Rationale

`trustProxy` decides `request.ip`, which the rate limits count by. The project names the proxies instead of counting
them: a count is right only while the number of hops in front stays what it was, and nothing says when it changes.

## Applies to

`src/infra/config/env.ts`, and `src/infra/http/app.ts`, where Fastify is created.

## Examples

```
✅  TRUST_PROXY=10.0.0.0/8
❌  TRUST_PROXY=1                    refused at the boot
```

## Enforcement

**Boot.** A value that is neither a boolean nor a list of addresses fails validation.

**Tests.** `app.spec.ts` proves that `X-Forwarded-For` is ignored by default and read behind a trusted proxy.

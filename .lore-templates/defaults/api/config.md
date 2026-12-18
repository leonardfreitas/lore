# Configuration defaults

## Rule

Read the environment in `src/infra/config/env.ts`. Ignore a variable the schema does not know.

Keep `.env` in `.gitignore`. Commit `.env.example` with every variable and a safe sample value. Begin a sample value
that must not reach production with `replace-`. Do not read an env file in production.

Refuse to start in production on what only development may run on: a value that begins with `replace-`, and an
`API_URL` or `WEB_ORIGIN` without https, unless it is loopback. Name each, as any invalid variable.

Load `.env` outside production with Node's `process.loadEnvFile`, inside `loadEnv()`, before validating.

Set `TRUST_PROXY` to what stands in front of the API: `false`, the default, when nothing does; the load balancer's
IPs or CIDRs, comma-separated, when one does; `true` only where nothing but the platform's proxy can reach the API.

## Rationale

A production that starts on a sample secret signs its tokens with a key anyone who read the template knows, and a
public address without https cannot carry a Secure cookie. Both work, quietly, so they are refused at the boot, where
someone is looking. Loopback is not public, so a production build still runs on the machine that built it.

**Unknown variables are ignored here, and that is deliberate.** Rejecting the unknown is the rule for request bodies;
a process environment legitimately carries `PATH`, `HOME` and whatever the CI runner sets. This exception is written
down so nobody harmonises it later.

**The file is loaded by `loadEnv()` rather than by the server** because the server is not the only entry point: the
ORM's CLI reads the configuration without starting it. Node's `--env-file` would work without code, but it has to be
typed on every command. One function every entry point calls keeps one policy, including *never in production*.

**`start:dev` also passes `--env-file-if-exists=.env`.** It loads nothing `loadEnv()` would not; it is there so
`node --watch` watches `.env` and restarts the API when it changes. `scripts/ports.mjs` writes a web app's new origin
into `WEB_ORIGIN` when it moves the app, and a running API that kept the old list refuses that app.

**`TRUST_PROXY` decides whose address a request comes from,** and the rate limits count by it. Behind a proxy,
`false` puts every client in the proxy's one bucket. With no proxy, anything else lets a client write its own
`X-Forwarded-For` and pick a fresh bucket for every request, which is why the default trusts nobody.

## Applies to

`src/infra/config/env.ts`, `.env.example`, and every entry point that loads the configuration.

## Examples

```
✅  JWT_SECRET=replace-this-with-at-least-32-characters      in .env.example
❌  JWT_SECRET=dev-secret                                     starts in production unnoticed
```

## Enforcement

**Boot.** Production refuses a `replace-` value and an address without https.

**Tests.** `app.spec.ts` proves that `X-Forwarded-For` is ignored by default and read behind a trusted proxy.

**Review only.** That `.env.example` gained the variable someone added to the schema. A drifted example is caught the
next time somebody clones, because boot names everything missing.

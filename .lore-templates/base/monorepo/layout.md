# Layout

## Rule

Keep what deploys apart from what is shared: an app is deployed, and a package exists only because apps import it.

Give the clients one contract with the API, in one package that every client imports and none copies
(`base/client/data.md`). **Let each app hand the package its own transport:** the package builds requests and reads
answers, and never performs the call itself.

When two apps need the same thing, it belongs in a package, never in one of the apps.

## Rationale

An app and a package have different lives. An app has a deploy, environment variables, a version in a store; a
package has none of that. One place for both erases a distinction that reappears in every later decision: what CI
builds, what a filter reaches, what has a Dockerfile.

The contract is what genuinely repeats across clients: how a URL is built, how an error body becomes the client's
error, what the wire shapes are. One copy instead of one per client does not stop the server drifting from it; it
stops the drift multiplying, and makes fixing it one place. Only the transport differs (the browser sends its
cookies, a mobile app reads a token from secure storage, a public page calls anonymously), so the transport comes from
outside.

## Applies to

The workspace root and everything under it.

## Examples

```
✅  createClient({ fetch: myTransport })               in each app
❌  the package calling fetch and reading secure storage itself

✅  apps/web → packages/api-contract ← apps/mobile
❌  apps/web/src/api-contract  and  apps/mobile/src/api-contract   two copies of one contract
```

## Enforcement

**Review only.** That no client grew a copy of the contract, and that the package performs no call.

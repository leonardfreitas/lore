# Configuration in a client

## Rule

**Never put a secret in a client.** Embed only values public by nature: the API's address, and a third-party
**publishable** key where the project uses such a service. A feature that needs a secret is performed by the API, and
the client calls the API.

Read the build's configuration in **one** module, `src/config.ts`, which exports a typed object. Nothing else in the
app reads the environment.

Keep `.env` out of Git, and commit `.env.example` with every variable and a safe sample value.

## Rationale

**There is no safe place in a client build.** Whoever holds the bundle, the `.apk` or the `.ipa` reads any string
inside it. The criterion is: **would this still be safe printed on a billboard?** A publishable key is designed for
exactly that; it is what the name means. This is the opposite of the API, where an environment variable is the right
place for a secret.

Obfuscating a secret instead would be a speed bump, extractable in minutes. Its worst quality is not weakness but the
*sense* of protection, which leads to embedding things nobody would embed knowing they were exposed.

One module is also the list of what is baked into the build.

## Applies to

Every client's configuration module, its `.env` files, and its build.

## Examples

```
✅  VITE_API_URL=https://api.example.com
❌  EXPO_PUBLIC_STRIPE_SECRET_KEY=sk_live_…
❌  NEXT_PUBLIC_DATABASE_URL=postgres://…
```

## Enforcement

**Review only, and it is the line that matters:** that nothing secret was added to a variable. Nothing breaks if it
is: the app works exactly as before, and the value is simply readable by anyone who downloads it.

A feature that appears to need a secret in the client is a feature that belongs on the server. That is the question to
ask before adding a variable, not after.

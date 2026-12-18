# Configuration in Expo

## Rule

Read configuration from `EXPO_PUBLIC_*` variables, with static dot notation, in `src/config.ts`.

<!-- lore:google -->
An OAuth client's id is public by nature, so Google's sheet reads its ids from `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and
`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; the client's secret stays on the API.
<!-- lore:end-google -->

Verify in the build that every expected variable exists, and fail the build when one is missing: in `app.config.ts`,
which Expo evaluates before bundling, throw when a variable is absent. Do not validate at runtime.

Set the variables in the pipeline's environment. **`expo export` reads them from the environment, not from `.env`.**

## Rationale

Expo states it directly: *"Do not store sensitive info, such as private keys, in `EXPO_PUBLIC_` variables. These
variables will be visible in plain-text in your compiled application."*

Expo inlines only static dot notation (`process.env['X']` is not replaced), so every variable must appear literally
somewhere, which the one config module already does.

Validation belongs to the build because that is where the fix is cheap: a missing variable found then is two minutes,
and found at boot it is a store submission and a review. At boot there is also nothing left to detect: an absent
variable was replaced by `undefined` at bundle time, so it is a constant rather than a missing value.

`app.config.ts` rather than a separate script, because Expo evaluates it on every bundle and every build: there is no
command that produces a binary without passing through it. **`.env` does not reach it during export:** verified with
Expo SDK 57, `expo config` loads `.env` while `expo export` evaluated the configuration without it and failed. That is
harmless in a pipeline, where the variables come from its environment, and surprising on a laptop, which is why the
template's README says so.

## Applies to

`src/config.ts`, `app.config.ts`, the `.env` files, and the build pipeline.

## Examples

```
✅  // config.ts
    export const config = { apiUrl: process.env.EXPO_PUBLIC_API_URL }
❌  process.env[`EXPO_PUBLIC_${name}`]     // not inlined; always undefined
❌  process.env.EXPO_PUBLIC_API_URL        // scattered through feature files
```

## Enforcement

**Build.** The build fails when an expected variable is missing, which is the only moment the fix is cheap.

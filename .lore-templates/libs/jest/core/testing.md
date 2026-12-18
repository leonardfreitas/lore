# Testing with Jest

## Rule

**`mobile` runs Jest with the `jest-expo` preset;** every other type runs Vitest. Only the runner changes: every
other rule of testing holds unchanged.

## Rationale

Expo's testing guide installs Jest with `jest-expo`, `@testing-library/react-native` peers `jest >=29`, and the
community Vitest integration for React Native has not been published since January 2024. **What it costs:** two
runners in one workspace with near-identical APIs, so `vi.fn` written in a mobile test is a mistake an assistant will
make.

**Three things a mobile test meets, verified with Expo SDK 57:** `render` from `@testing-library/react-native` 14 is
**asynchronous** and its matchers need no setup. `expo-secure-store` needs the native Keychain or Keystore, which Jest
does not have, so a test builds the auth client with an in-memory token store, which is why a form asks only for the
auth methods it calls. And `jest-expo` leaves the app manifest empty, so `expo-linking` cannot know the app's scheme:
a test that reaches `Linking.createURL` mocks it with the scheme it expects.

<!-- lore:google -->
Google's sign-in package asks for its native module as soon as it is imported, which Jest has none of, so
`jest.config.js` loads `test/support/google-sign-in.ts` before every mobile test: a stand-in that a test signing in
with Google tells what to answer. The package's own Jest setup mocks a path the app does not import.
<!-- lore:end-google -->

## Applies to

Every test of `mobile`.

## Examples

```
✅  jest.fn()          in a mobile test
❌  vi.fn()            Vitest's, which a mobile test does not run under

✅  await render(<SignInForm auth={auth} />)
❌  render(<SignInForm auth={auth} />)        asynchronous since version 14
```

## Enforcement

**The runner.** A mobile test that calls Vitest's API fails at once, since `vi` is not defined under Jest.

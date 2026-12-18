# Storage in Expo

## Rule

Use `expo-secure-store` as the secure store, for tokens and nothing else.

## Rationale

Secure storage could not hold more even if the rule wanted it to: iOS has historically refused values above roughly
2048 bytes, so a cached profile does not fit. Expo's own documentation also warns against relying on it as a single
source of truth for irreplaceable data.

## Applies to

Every token the app keeps.

## Examples

```
✅  SecureStore.setItemAsync(KEY, JSON.stringify(tokens))      both tokens, one key
❌  SecureStore.setItemAsync('profile', JSON.stringify(profile))  too large, and grants nothing
```

## Enforcement

**Review only.** That only tokens go to the secure store.

**Worth knowing rather than discovering:** **on iOS, secure-store data survives uninstalling and reinstalling the app**
with the same bundle ID. *Deleting the app to sign out* does not work, and a handed-on device stays signed in. Android
deletes it on uninstall.

# Storage in MMKV

## Rule

Use MMKV, version 4, as the ordinary storage. Do not use MMKV's own encryption.

Persist the TanStack Query cache to MMKV, with `createSyncStoragePersister` and a `maxAge`.

## Rationale

MMKV's encryption is not used because its key has to live somewhere. Embedded in the bundle it is public; in secure
storage, the secure store is being used anyway with one more step. The app sandbox already keeps other applications
out of MMKV; its encryption defends against filesystem access, a rooted device or an extracted backup, not against the
neighbouring app.

## Applies to

Every use of MMKV.

## Examples

```
✅  const storage = createMMKV({ id: 'app' });  storage.remove(key)
❌  const storage = new MMKV();                  storage.delete(key)     // the version 3 API

❌  storage.clearAll()          // takes theme and language too
```

## Enforcement

**Compiler.** The version 3 API does not exist in version 4, so code copied from older material does not build.

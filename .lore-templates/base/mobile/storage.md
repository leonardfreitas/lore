# Storage

## Rule

Put anything that **grants access if stolen** in the platform's secure store: the access and refresh tokens, and any
other token. Put everything else in the app's ordinary storage.

## Rationale

The criterion is *does this alone open somebody's account*. A token does. A name does not. A cached list of orders
does not: it reveals information, and revealing is not granting.

## Applies to

Every write to persistent storage on a phone.

## Examples

```
✅  the secure store: the access and refresh tokens
    ordinary storage: theme, last opened tab, cached responses
❌  ordinary storage: the session token        // works perfectly, protects nothing
```

## Enforcement

**Review only, and one line carries the weight:** that nothing granting access was written outside the secure store.
Nothing breaks if it is: the app works exactly the same, which is what makes it the mistake worth naming.

# Structure in tsyringe

## Rule

Give every port a `Symbol` token, exported beside its interface. Register each port's adapter in
`src/infra/di/<module>.di.ts`, which `src/infra/di/index.ts` calls. Never register a pure function.

Reach another module's use case by injecting its class. Do not use tsyringe's `delay()`.

## Rationale

The token is what the container resolves an interface by, since an interface does not exist at runtime.

`delay()` is presented in tsyringe's own documentation as the way out of an `undefined constructor` error: a patch
over a design already in a loop, which the base forbids.

## Applies to

`src/infra/di/` and every constructor that injects.

## Examples

```
✅  export const PROFILE_REPOSITORY = Symbol('ProfileRepository')
    container.register(PROFILE_REPOSITORY, { useClass: MikroOrmProfileRepository })
❌  constructor(@inject(delay(() => CreateOrderUseCase)) …)
```

## Enforcement

**Boot and route tests.** An unregistered token fails the first resolution that needs it.

**Review only.** That nobody reached for `delay()`.

# Tooling for tsyringe

## Rule

In `api`, enable `experimentalDecorators` and `emitDecoratorMetadata`, enable Biome's
`javascript.parser.unsafeParameterDecoratorsEnabled`, and turn Biome's `style.useImportType` off.

**Never import a class with `import type` where tsyringe reads its type at runtime**: a constructor dependency
injected without `@inject`.

## Rationale

**Biome cannot parse the API without the parser option.** `@inject(TOKEN)` on a constructor parameter belongs to the
legacy decorator proposal, and Biome reports every one as a syntax error, not a lint warning, until the option is on.

**`useImportType` breaks injection, and nothing reports it.** tsyringe resolves a dependency injected by class from
the type the compiler emits into the constructor's metadata. `import type` is erased from the output, so the emitted
type becomes `Object`, and resolving the class fails with *TypeInfo not known for "Object"*. It type-checks, and
because a use case is resolved per request, it fails on the first request to that route rather than at boot. The
rule's autofix would make that rewrite across the codebase in one pass, and written by hand the same `import type`
does the same damage, which is why the rule forbids the import and not only the lint rule.

## Applies to

The API's `tsconfig.json` and `biome.jsonc`, and every class tsyringe injects.

## Examples

```
✅  import { EntityManager } from '@mikro-orm/postgresql'
❌  import type { EntityManager } from '@mikro-orm/postgresql'   // TypeInfo not known for "Object"
```

## Enforcement

**Route tests.** A constructor dependency imported as a type fails the first request that resolves it, so a route
test covering that use case catches it. A use case tested only through its fake does not.

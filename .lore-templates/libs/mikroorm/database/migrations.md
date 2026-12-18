# Migrations in MikroORM

## Rule

Generate a migration from the entity diff with `pnpm db:migration:create`, then read and edit the draft before
committing. Run them with `pnpm db:migrate`, in the pipeline step before the deploy.

Keep the `package.json` in the migrations directory. It holds only `"type": "module"`.

Delete the `down` the generator writes.

## Rationale

The migrations are TypeScript that Node loads directly, by type stripping; the build never compiles them. They use
`import`, and without a declared module type Node guesses: it fails to parse them as CommonJS, reparses them as ES
modules, and warns `MODULE_TYPELESS_PACKAGE_JSON` in every process that runs them. The nearest `package.json` decides a
file's type, so the one in the migrations directory settles it for those files alone and leaves the CommonJS build
untouched.

## Applies to

Every file under the migrations directory.

## Examples

```
✅  migrations/package.json      { "type": "module" }
❌  no package.json there          a warning in every process that runs a migration
```

## Enforcement

**Tests.** The suite runs every migration on a fresh database, and a test checks that the schema then matches the
entities exactly.

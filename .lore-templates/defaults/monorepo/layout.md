# Layout defaults

## Rule

Put the apps in `apps/` and the packages in `packages/`.

Name an app's directory after its type (`apps/api`, `apps/web`, `apps/mobile`), never after the product. A second web
app, or an app renamed on purpose, is named for its role (`apps/backoffice`, `apps/blog`), still never after the
product. The directory, the package and the root script share that name, and `.lore/config.json` lists every app with
its type, and a web app with its framework. `api`, `web` and `worker` repeat; a workspace holds one `mobile`. An API
after the first is a basic API, without sign-in, and is named for its role too (`apps/billing`).

Start with one package, `packages/api-contract`: the contract the clients share (`defaults/client/data.md`).

Ship a package as TypeScript source. Do not build it to `dist/`, and do not give it a build step.

Create another package only when **two apps consume it**. While one app uses it, keep it inside that app.

Name a package for what it does. **Never `shared`, `common` or `utils`.**

Resolve `@/` to each app's own `src/`. Import a package by its name.

## Rationale

Source rather than a build, because a built package needs a build order and, without a watcher, produces the standard
monorepo failure: changing the package and not seeing the effect. Editing a type and seeing the error at once is what
makes sharing better than copying.

Two consumers, because one is evidence of nothing, and extracting early into a package costs more than extracting
early into a component. A name, because `shared` cannot grow wrongly only by never being able to grow rightly:
anything fits inside it.

## Applies to

The workspace root, `apps/` and `packages/`.

## Examples

```
✅  apps/api  apps/web  packages/api-contract
✅  apps/api  apps/web  apps/backoffice  packages/api-contract
❌  apps/acme-backend  packages/shared
```

## Enforcement

**Review only.** That a new package has two consumers and a real name, and that nothing crept into a `shared`
directory under another spelling.

**Worth knowing:** moving a file between apps calls for checking its imports. `@/` means something different in each
app, so a file moved to the same path in another app can compile while pointing elsewhere. That only happens with
generic code, which is the code that belonged in a package.

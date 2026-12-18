# Tasks and configuration

## Rule

Give the workspace root a `dev` script that starts every app, and one script per app, named after it, that starts only
that app. Give it `lint`, `typecheck` and `test` as well, each running in every package.

**Every app answers to `dev`.** When a framework names its development command differently, keep its name and alias
it.

**Give every app a port of its own.** The API holds 3000; a web app starts from its framework's port, and a second web
app on one framework takes the next.

Keep the compiler options in one file at the root, which every app and package extends, overriding only what differs.
Keep the linter's and formatter's shared settings at the root the same way, each app holding only what differs.

## Rationale

Starting everything is safe because starting one app is just as short. Without the app's own script beside it, typing
`dev` while expecting the app you work on would start every one; with it, starting everything is a choice rather than
an accident.
The root's scripts call `dev` and nothing else, which is why every app answers to that name: the root never needs to
know how each framework spells its development command.

Ports are fixed per app because `dev` starts them together, and a collision there fails only when two apps run at
once.

The other three belong at the root because that is what the pre-push hook calls. Leaving them out would mean each
person assembling their own command, and several versions of one.

One base configuration keeps five files from starting identical and diverging silently: one gains a flag, another does
not, and nobody notices until behaviour differs between apps.

## Applies to

The workspace root's `package.json` and configuration files, and every app's.

## Examples

```
✅  "web": the web app alone      "dev": every app
❌  an app without "dev"         the root's dev skips it in silence
```

## Enforcement

**The hook.** Pre-push runs the root's `typecheck`, so a type error in any package stops the push.

**Review only.** That a new app extends the base configuration rather than copying it, answers to `dev`, runs on a
port no other app uses, has a root script named after it, and is listed in `.lore/config.json`, where
`scripts/ports.mjs` finds it. `lore add <type> [name]` writes all of it; an app added by hand needs the same.

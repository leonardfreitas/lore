# Lore Desktop

Lore's desktop application, in Electron. It lives in Lore's repository, whose root `CLAUDE.md` governs it: the
language rules, asking before writing, and the branch flow. Read that first, then this.

## What this folder is

The Desktop is a **face of Lore's engine**, never a second implementation of it. It imports the engine of this same
repository, which Vite bundles into the main process, and `scripts/embed-lore.mjs` lays out the files the engine
reads in `resources/lore/`: the templates, the knowledge base, the release notes and a manifest. Everything it knows
about a project comes from what the engine exposes and from the files a project carries. The CLI and the Desktop share
one version, the repository's.

**The rule that follows from it:** when something is missing, the answer is to add it to the engine, not to
reimplement it here.

## Working on it

From the repository's root, `pnpm install` installs every package. Then, from `desktop/`:

```sh
pnpm start       # development; lays out Lore's files from this repository first
pnpm test        # the real engine and real projects, no mocks
pnpm lint
pnpm typecheck
pnpm smoke       # packages the app and checks it with the PATH an app opened from the desktop gets
pnpm make        # builds the app for this machine, in out/
pnpm icon        # draws build/logo.png over build/icon.svg into build/icon.png, .ico, and .icns on a Mac
```

**Tests use the real thing.** The engine layer generates, adopts, adds to and syncs real projects. Mocking it would
only prove that the mock matches an assumption. A change that touches packaging or the bundled engine is proven with
`pnpm smoke`, because unit tests cannot see a packaged app.

**The Desktop runs no project** (`plan.md`, step 5, item 7): no app, port, database or terminal. A project runs in
its own terminal, with its own scripts.

## Layout

```
src/main/       the environment layer and every call to the engine. No Electron in the files
                the tests import
src/preload/    the bridge, and nothing else
src/renderer/   the interface, following Lore's own web template
src/shared/     the IPC contract and the few pure rules both sides need
scripts/        laying out Lore's files, the icon, and the smoke check
```

The renderer never touches Node: `contextIsolation` is on, `nodeIntegration` is off, and everything crosses through
the contract in `src/shared/ipc.ts`.

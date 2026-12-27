# A company's repository

A company keeps its technical rules in a private repository of its own, which every project it starts draws from.
Lore's rules stay in it untouched, and the company's sit on top: they replace a default or a feature of Lore's, or add
a rule of their own, never the base. Decided in `plan.md`, step 5, on 2026-12-07 and 2026-12-15.

A company is optional. Without one, a project receives Lore's rules alone, as it always has.

## Its folders

Everything Lore reads sits in the repository's `.lore/`, as in a project, so the rest of the repository is the
company's.

| Path | Holds |
|---|---|
| `.lore/config.json` | `lore`, the version `.lore/lore/` came from, and `company`, the company's name, which also tells Lore the folder is a company's |
| `.lore/lore/` | Lore's four layers (`base/`, `defaults/`, `features/`, `libs/`) and `core/`, copied whole. Nobody edits them: `lore sync` brings a new version, and `lore check` names a file edited by hand |
| `.lore/SHA256SUMS` | The SHA-256 of every file of `.lore/lore/`, which `.github/workflows/lore.yml` checks in each pull request |
| `.lore/company/` | The company's rules, at the paths of Lore's layers but the base: `defaults/<area>/`, `features/<feature>/<area>/`, `libs/<library>/<area>/` |
| `.lore/decisions/` | One file per decision, `<YYYY-MM-DD>-<subject>.md` |
| `.lore/presets/` | Answers to `lore new`, one file per preset, `<name>.json` |
| `.lore/projects/` | One file per project that follows these rules, `<name>.json`, holding its Git address |
| `.lore/templates/` | Files `lore new` lays on Lore's templates, one folder per template, `<template>/` |

## A rule of the company's

A file of `.lore/company/` with the name of one of Lore's takes its place in every project: `company/defaults/api/
pagination.md` replaces `lore/defaults/api/pagination.md`, and `company/features/auth/api/auth.md` replaces Lore's
sign-in rules for the API alone. A file with a new name is a new rule. A library Lore does not cover is the company's to write, in
`company/libs/<library>/<area>/`, at the path of the rule it fulfils.

To a project, a company's rule is a default: the project may replace it in its `.context/`, giving the reason, and
never replaces the base.

## A template of the company's

The company's code sits on top of Lore's as its rules do: a file of `.lore/templates/<template>/` at the path of one of
Lore's `templates/<template>/` replaces it, and one at a new path is added, as `api/Dockerfile`. The folders take the
names of Lore's templates, `api`, `mobile`, `web-astro`, `web-next`, `web-vite`, `worker-lambda` and `worker-vps`, and
`workspace` for the root of a project of several apps. They are never a skeleton of their own, so Lore's features,
`verify.mjs` and `lore sync` still hold, and the rules still describe the code. Decided in `plan.md`, step 5, on
2026-12-18.

`lore new` and `lore add` lay them on as soon as Lore's template is copied, before the features the project did not
choose are cut, so a file of the company's marks what belongs to a feature or a language with Lore's markers,
`// lore:staff` to `// lore:end-staff`, in the files Lore cuts: `src/`, `test/`, `.env.example`, `README.md`,
`app.config.ts` and `jest.config.js`. A project receives them as code, never in its `.lore/`.

`lore company verify`, in the company's repository, proves them: it generates a project for each preset, from the
working copy as it stands, its templates laid on Lore's and its rules in `.lore/`, and runs Lore's `verify.mjs` on it,
the checks Lore's own CI runs: lint, typecheck, tests, build, the API against Postgres in Docker, and a commit through
the pre-commit hook. What a preset leaves out is answered with every feature, so no marker cuts the company's code
away. Without presets it generates each template the company changes, alone and with every feature: a worker beside
an API, and `workspace` as an API and a web app. When the company changes the `api` template, it also generates a
workspace with a basic API after the first, since the company's files reach an API with sign-in cut too: what in them
rests on signing in is marked `// lore:sign-in` to `// lore:end-sign-in`, and what only a basic API has, its token,
`// lore:basic-api`. A project that fails is kept, and the command names where. It needs
`pnpm` and Docker, and the ports 3000, 4173 and 5432 free, or `LORE_DB_PORT` for the database.

## A decision

A rule says what holds today, and is what an assistant reads. Its decision keeps, for people, what was decided, the
options weighed, why, who decided and when, and the rules it changes. Both change in one pull request: the pull
request is the discussion, and its merge the approval. A decision is named by its date, not a number, so two pull
requests open at once never claim the same name.

`lore decide` proposes one in the person's own working copy of the repository, never in the clone Lore keeps, which is
reset to the main branch each time it is fetched:

```sh
lore decide --title "Cursor pagination" --decided "Every list is paginated by cursor." \
  --options "Offset, or a cursor." --why "An offset skips rows that arrive while someone reads." \
  --rules defaults/api/pagination.md
```

In a terminal it asks for what the flags leave out. It writes `.lore/decisions/<YYYY-MM-DD>-<subject>.md`, with what
was decided, the options weighed, why, who proposed it and when, and the rules it changes, as one commit on
`lore/decision-<YYYY-MM-DD>-<subject>`. It then prints a prompt for the person's assistant to change those rules, and
the company's templates when the decision changes the code a project starts with, on the same branch. Pushing and
opening the pull request are the person's.

## A preset

A preset holds the fields of a project's `.lore/config.json` (`types`, `apps`, `architecture`, `multiTenant`,
`multiLanguage`, `languages`, `mcp`, `signIn`, `email`, `social`, `accounts`). It may leave any of them out, and
`lore new` asks what it left out.

## A project

`.lore/projects/<name>.json` holds `repository`, the project's Git address. What the project decided for itself is
read from its own repository when someone asks, never copied into the company's.

A project records its company's address and the commit it follows in its own `.lore/config.json`. Every merge in
the company's repository is an approved decision, so every commit is a version a project can follow.

## How it starts, and how Lore finds it

```sh
lore company init acme-rules --name Acme     # an empty folder: .lore/, a README, .gitattributes, and git init
lore company use git@github.com:acme/rules.git
```

`lore company init` writes the repository with the installed Lore's rules, and a `.gitattributes` that keeps every
checkout in LF, Windows included, as Lore's own repository does. Creating its remote and pushing are the
person's, so it lives on any Git host.

`lore company use` clones the repository with the person's own `git`, so a private repository needs no token in
Lore, or brings an existing clone up to the main branch's last commit, and makes it the default company. The clones
sit in the machine's data folder: `${XDG_DATA_HOME:-~/.local/share}/lore-companies/` on macOS and Linux,
`%LOCALAPPDATA%\Lore\companies\` on Windows, or wherever `LORE_COMPANIES` says, one folder per address
(`github.com/acme/rules`).

## A project of the company's

`lore new` follows the company named by `--company <address>`, or the default one, unless `--no-company` says
otherwise. It fetches the company first; when the fetch fails, it generates from the clone it has and says which
commit it used. A company whose `.lore/lore/` is of another version than the installed Lore is refused, since the
project's code comes from the installed Lore and its rules must describe it.

In a terminal, the company's presets are offered before any other question, "none" among them; `--preset <name>`
names one. A flag given beside a preset wins over it, and what the preset leaves out is asked.

The project's `.lore/` holds Lore's rules at their own paths and the company's under `.lore/company/`, at theirs. A
file of the company's replaces Lore's at the same path, file by file: `company/features/auth/api/auth.md` replaces
Lore's sign-in rules for the API, and the client's stay Lore's. A library's file of the company's, as one of Lore's,
arrives only for a library the project uses and beside the rule it fulfils. Its code is Lore's templates with the
company's laid on.

The project records the company in its `.lore/config.json`, `"company": { "repository", "revision" }`, and
`lore add` grows it from that commit, its rules and its templates, never from a later one. `lore new` ends by naming the file the company's
`.lore/projects/` needs once the project has a Git address of its own.

## Bringing what is new

`lore sync` brings what is new, as one commit on a branch of its own, `lore/sync-<…>`, which the person pushes and
opens a pull request for. It needs a clean work tree, and refuses a branch an earlier sync left.

- **In the company's repository,** it brings `.lore/lore/` to the installed Lore's version and `config.json` with
  it. Its report, `.lore/sync/SYNC.md`, says what Lore changed and names each rule of the company's that replaces a
  file of Lore's that changed, to compare with Lore's new one. It names the same way each file of `.lore/templates/`
  that replaces a file of Lore's templates that changed, and writes what Lore changed in them as
  `.lore/sync/templates.patch`, reading the earlier version's templates from a tag of Lore's clone or from npm; when
  neither has them, it names every file of the company's that replaces one of Lore's. Its prompt has an assistant
  propose what to bring over, each change with its decision.
- **In a project,** it fetches the company and moves the project to its main branch's latest commit; a failed fetch
  is refused. The company's `.lore/lore/` must be the installed Lore's version, so a company syncs before its
  projects. `.lore/` is renewed, the config records the new commit, and what the code needs is written as
  `.lore/sync/code.patch`, as for any project (`docs/upgrading.md`): its two references are Lore with the company's
  templates, at the commit the project followed and at the latest, so a template the company changed reaches the
  project even when Lore's version is the same. The report quotes the
  company's decisions merged since the commit the project followed, and the prompt has the project's assistant bring
  the code in line with the rules that changed.

## Checking

Lore writes `.lore/SHA256SUMS` beside what it writes in `.lore/`, in the format `sha256sum` reads, and
`.github/workflows/lore.yml`, which checks it in each pull request: a file edited, added or removed by hand fails
it. In a project the CI needs neither Lore nor the company, whose repository is private, so it holds no secret. In
the company's repository the workflow runs Lore too, at the version its `.lore/config.json` names, from npm: `lore check`, then
`lore company verify`. In a project the sums cover all
of `.lore/` but `config.json`, where a project adds its languages, and the last sync's report; in the company's
repository, `.lore/lore/`.

`lore check`, on a person's machine, says the same, and in a project what needs the company, as warnings that do
not fail it:

- a project behind its company's main branch, fetched then, or the clone Lore has when it cannot be;
- a project the company's `.lore/projects/` does not list, matched by its `origin` address, SSH and HTTPS alike;
- an exception of `.context/`, each one's `Replaces .lore/<path>: <why>` line (`core/context.md`): one that replaces
  the base, names a file `.lore/` no longer holds, or gives no reason.

In the company's repository it also names what `lore new` cannot lay on Lore's templates, as errors: a folder of
`.lore/templates/` that is not one of Lore's templates, a marker that names neither a feature nor a language, and a
block left open or closed twice.

It lists every exception the project makes too, which is what a company reads to see a rule its projects keep
replacing. A company does not lock a rule of its own: to a project, a company's rule is a default.

`lore company projects`, in the company's repository, does it for every project `.lore/projects/` lists: it clones each
one shallowly with the person's own `git`, so a private project needs no token, and checks it. It says, a line a
project, which is behind and by how much, which has a file of `.lore/` edited by hand, how many exceptions each makes,
and which could not be cloned. Last, it sets apart an exception several projects make, the sign that a rule is wrong
and goes back to the company as a decision.

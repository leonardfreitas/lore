# Lore

Lore starts and grows TypeScript projects the way its owner builds them. Each choice, from the framework to how a
module is laid out and how authentication is wired, was made once, written down with its reasons and its cost, and
turned into code that runs. A project receives that code, installed and proven by starting, and a `.lore/` folder of
the conventions it follows, which any AI assistant working in it reads: **the conventions live in the project, not in
someone's head.**

It also gives those conventions to a project built without it, carries a project from one version to the next, and
is where what is learned building them accumulates. It is open source, under the [MIT license](LICENSE), for any
company to use.

Lore was called Prumo. Its history before this repository was public, and Prumo's, live in private archives.

## Requirements

Node 22.23.4 or later, pnpm 10.26 or later, and Docker for anything with an API. `lore doctor` checks
all of it. Lore runs on macOS, Linux and Windows.

On Windows it runs natively: the project lives in a Windows folder, and the Windows Node and pnpm run it.
Docker Desktop, with its WSL2 backend and set to Linux containers, is only where the database and the API's
tests run.

Inside a WSL distribution, with the distribution's own terminal, Node, pnpm and Docker, Lore is on Linux, which is
supported, though not tested on WSL specifically. Mixing the two is not supported: Windows tools, Lore Desktop
included, working on a project inside the WSL filesystem (`\\wsl$` or `\\wsl.localhost`).


## Installing

The `lore` command is the npm package [`@leonardfreitas/lore`](https://www.npmjs.com/package/@leonardfreitas/lore),
and needs Node 22.23.4 or later:

```sh
npm install --global @leonardfreitas/lore
```

`lore self-update` brings it to the latest release through npm.

**Lore Desktop** comes from Lore's installer, which also installs the command, the same npm package, so a machine has
one `lore`. The installer clones this repository over HTTPS, with no account needed, so the machine needs Git and Node
22.23.4 or later. Lore Desktop is built on the machine, which needs the Xcode Command Line Tools on macOS, `build-essential` and `python3` on Linux, and
the Visual Studio Build Tools with "Desktop development with C++" on Windows. The installer checks each one, and says
how to get what is missing.

Download `install.sh` (macOS and Linux) or `install.ps1` (Windows) from this repository's page, then run it:

```sh
sh install.sh
```

```powershell
powershell -ExecutionPolicy Bypass -File install.ps1
```

It clones Lore at its latest release into `~/.local/share/lore` (`%LOCALAPPDATA%\Lore\lore` on Windows), builds Lore
Desktop into `/Applications` on macOS, the applications menu on Linux, and the Start menu on Windows, and installs the
`lore` command through npm, packed from that same release. It removes the launcher an installer before 1.5.0 wrote in
`~/.local/bin` (`%LOCALAPPDATA%\Lore\bin`). npm must be able to write where it keeps global packages: a Node from a
system package keeps them in a folder of root's, and `npm config set prefix ~/.local` moves them to one of your own.

**Updating:** Lore Desktop's page *This machine* says when a new release is out, and **Update Lore** builds it while
the app keeps running, then restarts into it; `lore self-update` does the same from a terminal on a machine the
installer set up. Both run the installer in the clone, which follows release tags only. A failed update leaves Lore as it was.

**Working on Lore itself** is a clone of your own, on a branch, which the installer and the update leave alone:

```sh
git clone https://github.com/leonardfreitas/lore.git
cd lore
pnpm install
```

The repository holds the engine (`engine/`), the command over it (`cli/`), Lore Desktop (`desktop/`), the templates
and the conventions they ship.

## Running it

```sh
lore new my-app
```

It asks what to build, writes the project into `my-app/`, runs `git init`, and installs. Nothing is
committed, so the first commit is yours and the diff shows everything Lore wrote. `lore new .`
writes into the current directory instead, which must be empty, and names the project after it. If
anything fails or is interrupted, Lore removes what it wrote, so the same command can run again.
A project cannot be named `api`, `web` or `mobile`: those are the names its apps take inside
a workspace. Nor can it take the name of a package that pnpm's compatibility database extends, such as `ws`:
pnpm applies the extension to the project's own `package.json` and installs what it adds. Lore names
the packages and suggests another name.

Every question also has a flag, which is how CI runs it without a terminal. Outside an interactive
terminal every question that applies needs its flag, the layout of a single type included: a missing
answer is an error rather than a default, so nothing important gets decided by silence:

```sh
lore new my-app --types api,web --single-tenant --single-language --languages en --no-mcp --sign-in password --email --no-social
lore new my-api --types api --alone --single-tenant --multi-language --languages pt-BR,en --sign-in email-code
lore new my-shop --types api,web:next --single-tenant --multi-language --languages es-419,en,pt-BR --no-mcp --sign-in email-code --social google
```

| Flag | What it answers |
|---|---|
| `--types api,web,mobile` | What the project contains. More than one type makes a workspace. `web:vite`, `web:next` or `web:astro` chooses the web app's framework; `web` alone is Vite, and a terminal asks |
| `--app <name>=<type>` | Advanced, repeatable: an app with a name of its own, as `--app backoffice=web` or `--app blog=web:astro`. A type left out of `--types` and given here is renamed. Only `web` repeats, on any framework, and an `--app` makes a workspace |
| `--alone` or `--monorepo` | How a single type is laid out, so one type needs one of them. Several types always make a workspace and refuse `--alone` |
| `--multi-tenant` or `--single-tenant` | Whether the application serves several tenants. Multi-tenant ships the `multi-tenancy` conventions; the generated code itself is not tenant-aware yet |
| `--single-language` or `--multi-language` | Whether the project speaks one language, its words written where they are shown, as a person writes them by hand; or speaks from messages, one file per language with a base the others are checked against, so a language is added later as a file and its translation. A project of one language has nothing of the second: no messages, no language switcher, no language in its addresses or its accounts |
| `--languages en,pt-BR,es-419` | The languages the project speaks: with `--single-language` exactly one; with `--multi-language` one or more, the base first, the one spoken when none of a person's fits. Lore translates its templates into these three; another is added once a multi-language project exists, as `.lore/features/languages/core/languages.md` says |
| `--mcp` or `--no-mcp` | With an api and a web: whether AI assistants reach the API through MCP, signed in as the user |
| `--sign-in password,email-code,phone-code` | With an api: how people sign in, one or more. `password` is an email and a password; `email-code` and `phone-code` a 6-digit code sent by email or by text, the first of which creates the account. Texts go only to the countries in `SMS_COUNTRIES`. Social sign-in comes on top of them, never alone |
| `--email` or `--no-email` | With an api and `password`: email verification and password reset, by a 6-digit code sent through the `Mailer` port, which writes to the log until you give it a provider |
| `--social google,apple` or `--no-social` | With an api and a web or mobile: sign-in with Google, Apple, or both |
| `--accounts self` or `--accounts staff` | With an api: who opens the accounts. `self`, the default, is each person, by signing up or by a first code or provider. `staff` is a project whose staff open them: password sign-in alone, no sign-up and no deleting one's own, roles with permissions, a temporary password shown once and replaced at the first sign-in, disabling in place of deleting, and `pnpm user:create-admin <email>` for the first admin |
| `--company <address>` | Follows a company's rules, from its repository's Git address; without it, the default company `lore company use` set ([`docs/company.md`](docs/company.md)) |
| `--no-company` | Follows Lore's rules alone, even with a default company |
| `--preset <name>` | Starts from one of the company's presets; a flag given beside it wins. In a terminal, the company's presets are offered first |
| `--company-revision <commit>` | Draws from that commit of the company `--company` names, in place of its latest: what `lore sync` asks of an older version to rebuild what a project was given |
| `--skip-install` | Stops after writing the files |

## A project that already exists

`lore init`, from the project's root, gives a project built without Lore the `.lore/` context, and changes no
code: nothing is installed, configured or moved. It reads what the project holds from its `package.json` files, as
an api on Fastify or a web app on Next, and a terminal confirms it. It then asks `lore new`'s other questions, which
here choose the conventions that apply. An app on a framework Lore is not written for, such as Express or Vue, is
taken all the same, with a warning: the conventions become where it is going, and the framework changes only when
the team asks.

```sh
lore init
lore init --types api,web:next --single-tenant --single-language --languages en --no-mcp --sign-in password --no-email --no-social
```

The project gets `.lore/`, an empty `.context/INDEX.md` unless it kept one, and the pointer at the top of
`AGENTS.md`, above whatever the file already said; `CLAUDE.md` gains an `@AGENTS.md` import, and
`.github/workflows/lore.yml` checks in each pull request that `.lore/` is as Lore wrote it. `.lore/core/adoption.md`,
which only an adopted project receives, tells the assistant how the project is brought in: new code follows the
conventions, the code a request touches is adjusted in the same change, and anything larger is proposed, never made
unasked. `init` ends by printing a prompt to hand the assistant: it surveys the project against `.lore/`, proposes
the project's own rules for `.context/`, and maps what stands apart, without changing code. `lore init --prompt`
prints it again, and `lore init --detect` only shows what was found.

`lore add`, `lore db` and `lore clean` work on the code `lore new` generates, so an adopted project refuses them.

A Prumo 1.0.0 project is converted, not adopted. Prumo 1.0.0 generates what Lore 1.0.0 does but for the name, so
`lore init` renames `.prumo/` to `.lore/` and changes the name in every text file Git tracks. It needs a clean work
tree, or `--force`, and removes the reports in `.prumo/upgrades/`. An older Prumo project reaches 1.0.0 with
`prumo upgrade` first. The Desktop does not convert.

## Commands

| Command | What it does |
|---|---|
| `lore new [name \| .]` | Generates a project |
| `lore init` | Gives an existing project the `.lore/` context, without changing its code |
| `lore sync` | In a project: brings its `.lore/` to its company's latest rules and this version, and writes what changed in its code as a patch for its assistant, in `.lore/sync/`, as a commit on a branch of its own. In a company's repository: brings Lore's rules there to this version |
| `lore check` | Says what in the project is not as Lore wrote it: a file of `.lore/` edited by hand fails, which the project's CI checks too; an exception of `.context/` to the base or with no reason, its company's rules ahead of it, and its absence from the company's list only warn. In a company's repository, a file of `.lore/lore/` edited by hand. [`docs/company.md`](docs/company.md) describes it |
| `lore learn [path...]` | Reads what each project's `.context/` decided since its last `learn`, and prints a prompt for an assistant in this clone to propose which rules join `.lore-templates/`. The projects are only read |
| `lore company init <folder> --name <company>` | Writes a company's repository of rules into an empty folder, with Lore's at this version, and runs `git init`. [`docs/company.md`](docs/company.md) describes it |
| `lore company use <address>` | Clones a company's repository with your own `git`, or brings the clone up to date, and makes it the default company |
| `lore add <type> [name]` | Inside a workspace: adds an app, named after its type unless a name is given, as `lore add web backoffice` or `lore add web:next shop`. It gets the next free port, the shared contract, the API's trust when it is a web app, and the `.lore/` areas it needs. Only the Lore version that generated the project adds to it |
| `lore db` | Inside a project with an API: creates the development database in Docker and writes its URL into `.env` |
| `lore clean` | Removes what the project needed only once, today the database setup, once the database exists. Only the Lore version that generated the project cleans it |
| `lore doctor` | Checks Node, pnpm, git and Docker on this machine, and that Docker runs Linux containers |
| `lore self-update` | Brings Lore to the latest release: through the installer in Lore's clone, with Lore Desktop, on a machine the installer set up, and through npm otherwise; a working copy on a branch is updated with git instead |
| `lore version` · `--version` · `-v` | Prints the CLI version |
| `lore help [command]` · `--help` | Lists the commands, or describes one |

Every command takes `--json`: stdout then holds exactly one document, `{ "ok": true, "command", "data" }` or
`{ "ok": false, "command", "error": { "code", "message" } }`, anything written for a person goes to stderr, nothing
is asked, and the exit code is 0 only when `ok` is true.

## What it generates

| Type | What you get |
|---|---|
| `api` | Fastify with a domain/infra structure, tsyringe, Zod, MikroORM on PostgreSQL, its own JWT authentication, Swagger UI, Vitest with Testcontainers |
| `web` | React, Tailwind, shadcn/ui, forms validated with Zod, and the same sign-in on each framework. **Vite** (the default): TanStack Router and Query, an app behind a sign-in. **Next**: the App Router, public pages rendered on the server for search engines, the signed-in area in the browser. **Astro**: pages built ahead of time with no JavaScript, React islands where something acts |
| `mobile` | Expo with Expo Router, NativeWind, MMKV, and the tokens kept in `expo-secure-store` |
| `worker` | Work the API does on a schedule. **Lambda** (the default): AWS Lambda functions bundled by esbuild and deployed with SAM. **VPS**: one Node process scheduling its jobs with croner, in Docker on a host of your own, deployed over SSH. Only beside an api, in a workspace; it calls the API's internal routes and holds no database credential. It ships a daily prune of ended sessions |

One type produces that project on its own. Several produce a pnpm workspace: each application under
`apps/`, named after its type unless it was named on purpose, the wire contract shared through `packages/api-contract` so a change on one side breaks the
other at typecheck, and one version per dependency held in a catalog.

Every template is committed here in full, and none of them is generated by calling somebody else's
scaffolder at install time. Each one installs, passes lint and typecheck, builds, starts, and passes
its own tests before it ships. Versions are pinned exactly, with no carets, so two projects generated
a month apart are the same project.

## What lands in the project

| File | What it is |
|---|---|
| `.lore/` | The conventions, in twenty-one areas. Only the areas the answers call for are copied |
| `.lore/INDEX.md` | One line per document. Generated by the tool, and safe to regenerate |
| `.context/INDEX.md` | The project's own rules, which win over `.lore/`. Written empty; the assistant adds a rule when the developer states one, as `.lore/core/context.md` says |
| `AGENTS.md` | The pointer into `.context/` and `.lore/`, read by Codex, Cursor, Copilot, Gemini CLI and others |
| `CLAUDE.md` | An `@AGENTS.md` import, for Claude Code |

The twenty-one areas are `core`, `i18n`, `api`, `database`, `client`, `web`, `web-vite`, `web-next`, `web-astro`,
`mobile`, `worker`, `worker-lambda`, `worker-vps`, `monorepo`, `multi-tenancy`, `mcp`, `codes`, `email`, `phone`,
`social` and `staff`. Only `core` ships unconditionally, because everything in it is true of every type;
the rest follow the answers, since advice about a platform the project does not have is worse than
no advice at all.

`.lore/` is Lore's: `lore sync` renews it. `.context/` and the code are the team's, and Lore never rewrites
them.

## Where the rest is written

| Document | Holds |
|---|---|
| [`docs/stack.md`](docs/stack.md) | What is locked, what was deliberately dropped, and the version floors |
| [`docs/structure.md`](docs/structure.md) | The `.lore/` layout, and the rule deciding which areas a project receives |
| [`docs/document-template.md`](docs/document-template.md) | The shape every convention document fills |
| [`docs/maintaining-templates.md`](docs/maintaining-templates.md) | How a template is changed, and how the change is proved |
| [`docs/upgrading.md`](docs/upgrading.md) | What each release changed in the files it generates, and how an existing project carries it over |

## Lore Desktop

The desktop app lives in `desktop/`: it lists projects, reads their conventions, creates, adopts and syncs projects
through the same engine, and learns from every project in its list at once. A new project follows the default company
and may start from one of its presets, and `lore check` runs in the list and on each project's screen. Its Company
screen reads the company's rules, decisions, projects and presets, and proposes a decision on a branch of the person's
working copy. It runs none of their apps. `pnpm desktop`
starts it from the clone, and `pnpm --filter desktop make` builds the app for the machine it runs on. Its version is Lore's.

## Releasing

A release is a version in the root `package.json`, one for the CLI and the Desktop, merged to `main` and tagged
`v<version>` there. The tag publishes the `lore` command to npm, through
[`.github/workflows/publish.yml`](.github/workflows/publish.yml), and is the release the installer checks out.

## Syncing a project

`lore sync`, from the project's root, brings it to the version of the CLI that runs it, and to its company's latest
rules when it follows one ([`docs/company.md`](docs/company.md)). It generates two reference projects from the answers in `.lore/config.json`,
one at the project's version and one at this, and compares them. The reference at the project's version comes from
that version's CLI: from its tag in Lore's clone when the clone holds it, which a Desktop finds where it was built from,
and otherwise from npm, which holds every version from 1.5.0 on. An earlier version needs the clone. Everything it changes is one commit
on a branch of its own, `lore/sync-<version>`, so the work tree must be clean and Git must know who you are.

- `.lore/` is replaced by the new version's at once, and `config.json` says the new version.
- What the team had changed in the old `.lore/` goes into the report, to become rules in `.context/`.
- What the two versions generate differently is written as `code.patch`, which the project's assistant applies.
  Both references are formatted with the project's own Biome first, so the patch applies to the formatted project.
- AGENTS.md, CLAUDE.md and `.context/INDEX.md` are carried over only where the team never changed them.
- The prompt has the assistant propose removing from `.context/` each rule the new `.lore/` now says the same way,
  such as one `lore learn` brought into Lore, and remove only what the developer confirms.

The report is `.lore/sync/SYNC.md`, with what each release changed and why, from
[`docs/upgrading.md`](docs/upgrading.md); each sync replaces it, and Git keeps the earlier ones. The command ends
with a prompt to hand the assistant, and `lore sync --prompt` prints it again. A project `lore init` adopted gets
only the new conventions, which come in as `.lore/core/adoption.md` says. Any project from 1.0.0 on can be synced.

## Learning from a project

`lore learn`, with one or more project paths or from a project's root, gathers what each project's `.context/`
changed since its last `learn`: every rule the first time. It records each project's commit in `learned.json`, at the
root of Lore's clone, keyed by the project's name, and prints a prompt for an assistant in a session opened here. The
assistant proposes which rules hold for every project of their kind, where each goes in `.lore-templates/`, and, apart,
the ones that contradict a rule of Lore's; it writes only what the owner confirms, and opens a pull request that
carries `learned.json` too. The projects are only read, and a project with nothing new is left out. In Lore Desktop,
**Learn** on the projects screen does this for every project in the list, and skips, with a warning, one it cannot
read. It needs Lore's clone, its own or the installer's: the npm package alone refuses.

## Status

1.0.0 is Lore's first version: every template runs, and every generated project is verified in CI
before a version. What a generated project looks like keeps changing with what its owner needs, and
`lore sync` carries a project from one version to the next.

## Contributing

Issues and pull requests are welcome. Lore is opinionated, and its owner decides what goes in:
[`CONTRIBUTING.md`](CONTRIBUTING.md) says how.

## License

[MIT](LICENSE).

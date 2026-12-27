# Upgrading a project

`lore sync` carries a project to a later version: it does the method below itself, replaces `.lore/`, and
writes what changed in the code as `.lore/sync/code.patch`, with a report and a prompt for the project's assistant,
all in one commit on a branch of its own. The report quotes this file's sections for every release in between, so **each release that
changes what a project holds adds its section here**, saying what changed and why.

The method stays written out for a team that carries a change over by hand.

The version that generated a project is `lore` in its `.lore/config.json`.

## The method

Generate two reference projects with the same answers, one at the version the project came from and one at
the version you are moving to. The difference between them is what Lore changed; the difference between the
older one and your project is what your team changed.

1. Read the answers from `.lore/config.json` and turn each into its flag:

   | Field | Flag |
   |---|---|
   | `types` | `--types api,web` |
   | `apps` | `--app <name>=<type>` for each app whose name is not its type, in order; those types leave `--types`. A web app with a `framework` other than `vite` is `web:<framework>`, in `--types` or `--app` |
   | `architecture` | `--alone` or `--monorepo` |
   | `multiTenant` | `--multi-tenant` or `--single-tenant` |
   | `multiLanguage` | `--multi-language` or `--single-language` |
   | `languages` | `--languages pt-BR,en`, the base first |
   | `mcp` | `--mcp` or `--no-mcp` |
   | `signIn` | `--sign-in password,email-code` |
   | `email` | `--email` or `--no-email` |
   | `social` | `--social google,apple`, or `--no-social` when it is empty |

   A field appears in the config from the release that asked it. A config without one was written before it, so
   the reference at the old version leaves that flag out, and the reference at the new one passes the answer the
   project had, as that release's section below says.

2. Generate both, under the project's own name so that nothing differs by name alone. The new one comes from the
   installed `lore`. The old one comes from the tag `v<version>` of Lore's clone: a worktree on it, with
   `pnpm install --frozen-lockfile --prod --filter @lore/engine --filter @lore/cli`, and that worktree's CLI.

   ```sh
   (cd ../ref-old && node <worktree>/cli/src/cli.ts new acme --types api,web --monorepo --single-tenant --single-language --languages en --no-mcp --sign-in password --no-email --no-social --skip-install)
   (cd ../ref-new && lore new acme --types api,web --monorepo --single-tenant --single-language --languages en --no-mcp --sign-in password --no-email --no-social --skip-install)
   ```

   Then format both with the project's own Biome, as `lore new` formatted the project once it was installed;
   otherwise a diff differs from the project's files by the formatter alone:

   ```sh
   (cd ../ref-old/acme && "$OLDPWD/node_modules/.bin/biome" check --write)
   (cd ../ref-new/acme && "$OLDPWD/node_modules/.bin/biome" check --write)
   ```

3. Diff each file the sections below list:

   ```sh
   git diff --no-index ../ref-old/acme/scripts/ports.mjs ../ref-new/acme/scripts/ports.mjs   # what Lore changed
   git diff --no-index ../ref-old/acme/scripts/ports.mjs scripts/ports.mjs                   # what your team changed
   ```

   When the second diff is empty, copy the new file over. When it is not, the file is the team's now: apply
   Lore's change to it by hand, and keep what the team wrote.

**Do not overwrite blindly.** A generated file the team edited carries decisions Lore knows nothing about,
and copying the new version deletes them without a trace. That holds most of all for `package.json`,
`README.md`, `.env` (whose secret is generated afresh for every project) and the `.lore/` documents, which
belong to the team from the day they are written.

`lore sync` formats both references the same way, with the project's Biome, and skips it for a project that was
never installed, which was never formatted either.

## Where a file lands

A path below is given as the project sees it when generated `alone`. In a workspace, each app's files sit under
`apps/<name>/`, the name being the app's type unless it was named on purpose, and the workspace root holds its own
`scripts/ports.mjs`, `.githooks/`, `.gitattributes` and `.github/`: an app inside a workspace has none of the last
three of its own.

## What changed, release by release

### 1.0.0

Lore's first version. It generates what Prumo 1.0.0 generated, under the new name: `.lore/` in place of `.prumo/`,
the key `lore` in `.lore/config.json`, and `lore` wherever the code and the documents said `prumo`. A Prumo 1.0.0
project becomes a Lore 1.0.0 one with `lore init`, which makes that change. An older Prumo project reaches Prumo
1.0.0 with `prumo upgrade` first.

### 1.1.0

The knowledge base learns from the first `lore learn`, over two projects, and the API follows the first of the rules
it brought.

- **An access token stops with its session.** The auth hook reads the session a token names on every request,
  through `CheckAccessUseCase`, and so does the MCP route: signing out, a reset password, a deleted account or an
  ended membership refuses the next request, where it used to wait up to fifteen minutes for the token to expire.
  It costs one lookup by primary key per request. `code.patch` carries the use case, the hook, the MCP route, a
  `Session.isActive` and their tests; nothing else in the project needs to change.

- **Change your own password,** in a project with password sign-in: `POST /api/auth/password` asks for the current
  password, ends every session and hands the one asking a new one, and each client's profile gains the form. The
  contract's auth client gains `changePassword`. `code.patch` carries the use case, its errors, the route, the
  messages in each language, the forms and their tests.

- **Production refuses to start on development stand-ins:** a value from `.env.example` that begins with `replace-`
  (`JWT_SECRET`'s does), an `API_URL` or `WEB_ORIGIN` without https unless it is loopback, and `LogMailer` or
  `LogTextMessages`. A project already deployed on one of them stops at its next start, and says which: give it a
  real secret, https, or a real adapter (`.lore/email/mailer.md`, `.lore/phone/text-messages.md`) before deploying
  this version. Development and tests are unchanged.

The documents below change nothing a project runs; `.lore/` carries them.

- `api/authorization.md`, new: a resource the user cannot see answers 404, one they can see and cannot act on
  answers 403, and a check names a permission, never a role.
- `database/transactions.md`: publish after the commit, and make a repeated input harmless with a unique index.
- `database/entities.md`: a calendar date is `date`, a time of day is `text` in `HH:MM`, and a day's boundaries
  are computed in a named time zone, never the server's.
- `core/context.md`: `.context/` may keep working documents, listed apart from the rules, and an open product
  question stays a question.

### 1.2.0

Workers, and the internal routes they call.

- **Every API gains internal routes**, under `/api/internal` in `internal.controller.ts`, for a worker to call with
  `WORKER_TOKEN`. Without the token, or with no `WORKER_TOKEN` in the API's environment, they answer 404, so nothing
  changes until one is set; `.env.example` names it, commented. The first is `POST /api/internal/sessions/prune`,
  which deletes the sessions that ended more than thirty days ago, through `PruneSessionsUseCase` and the session
  repository's new `deleteEndedBefore`. `code.patch` carries them and their tests.
- **A worker** is a new type, `worker:lambda` or `worker:vps`, which `lore new` and `lore add` offer beside an api in a
  workspace. An upgraded project gets one with `lore add worker:lambda` or `lore add worker:vps`, which writes one
  token into the API's `.env` and the worker's.
- `.lore/` gains `api/internal-routes.md`, and, in a project with a worker, the `worker/` area and its kind's,
  `worker-lambda/` or `worker-vps/`.

### 1.3.0

Accounts the staff open, as a new answer, and what every project's API changes for it.

- **`lore new --accounts staff`** is a project whose staff open the accounts: password sign-in alone, no sign-up and
  no deleting one's own, roles with permissions, a temporary password the API requires replaced, disabling in place
  of deleting, the routes at `/api/v1/users`, and `pnpm user:create-admin <email>`. An existing project stays as it
  is, `self`, and its config records it on the upgrade; turning one into the other is not an upgrade. Its clients
  replace a temporary password before anything else, and each web app has `/users`; Lore Desktop asks the question
  in its new-project form.
- **Every API**: `CheckAccessUseCase` answers who a request comes from, `Access` or `null`, in place of a boolean,
  and the auth hook and the MCP route read it; the user and profile repositories mark their `delete` as what
  deleting one's own account needs. In the tests, `testApp()`'s `signUpWithPassword` is `signInWithPassword`, and
  `authFakes()` opens an account with a password through `withPassword`, as each way of opening one does.
  `code.patch` carries them and the specs that use them.
- `.lore/api/auth.md` says which paragraph is about signing up and which about deleting one's own account, and a
  project of the staff gains the `staff/` area.

### 1.4.0

Security fixes, in what a project depends on and in accounts the staff open.

- **Dependencies with known vulnerabilities, bumped:** `next` 16.4.6 (remote code execution in image optimization,
  `use cache` and `next/og`), `@modelcontextprotocol/server` and `client` 2.4.0, `zod` 4.6.7 and `fastify` 5.12.8.
  `code.patch` carries each app's `package.json`; install after applying it. Expo 57 still brings
  `decode-uri-component` and `minimatch` with advisories, through its router and its command line, which Expo SDK 58
  leaves behind; `shadcn`'s command line brings an older `zod`. None runs in the API.
- **A project of the staff:** a disabled account's password reset by email is refused as a wrong code; enabling an
  account ends its sessions; changing an account locks both accounts and reads the actor's right again under the
  lock; and nobody gives a role, changes an account or takes a temporary password for one that holds a permission
  they lack, answered **403** `not_permitted`. The MCP route refuses an account with a temporary password, as the hook
  does. `UserRepository` gains `lockById`.

### 1.5.0

The first rules split into layers, and the base's first rule checked.

- **`.lore/database/` is split** into `.lore/base/database/`, `.lore/defaults/database/`,
  `.lore/libs/mikroorm/database/` and `.lore/libs/postgres/database/`, which the index lists side by side, subject by
  subject. The rules are the same ones; each sits in its layer. A rule of `.context/` that names a file of
  `.lore/database/` names its new path.
- **`.lore/core/` and `.lore/api/` are split the same way.** `core/` keeps only `context.md` and, in an adopted
  project, `adoption.md`; `.lore/api/` is gone. The rest sits under `base/`, `defaults/`, `libs/<library>/` and, for
  what Lore generates, `features/<feature>/`: sign-in in `features/auth/api/auth.md`, an API's languages in
  `features/languages/api/languages.md`, the routes only a worker calls in `features/workers/api/internal-routes.md`.
  The kinds of a domain error now name `throttled` (429), which the code always had.
- **`.lore/client/`, `.lore/web/`, `.lore/mobile/` and each web framework's area are split the same way.**
  `.lore/web-vite/`, `.lore/web-next/` and `.lore/web-astro/` are gone: a framework is a library now, under
  `libs/vite/`, `libs/next/` and `libs/astro/`. A library's file reaches a project only beside the rule it fulfils, so
  a framework's `languages.md` comes only with several languages.
- **`.lore/monorepo/` and `.lore/worker/` are split the same way, and every other area becomes a feature.**
  `.lore/worker-lambda/` and `.lore/worker-vps/` are gone: where a worker runs is a library, under `libs/aws-sam/`,
  `libs/croner/` and `libs/docker/`, beside `features/workers/worker/deploying.md`. `.lore/i18n/`,
  `.lore/multi-tenancy/`, `.lore/mcp/`, `.lore/codes/`, `.lore/email/`, `.lore/phone/`, `.lore/social/` and
  `.lore/staff/` move whole to `features/<feature>/<area>/`: the languages to `features/languages/core/`, the tenants
  to `features/tenancy/api/` and `features/tenancy/client/`, the rest under `api/`. In a multi-tenant project the
  base's rule that the tenant comes from the session now sits in `base/api/authorization.md` and
  `base/client/data.md`.
- **The API's `biome.jsonc`** refuses, in `src/domain/`, any import but `zod`, `tsyringe`, the relation types of
  `@mikro-orm/core`, the languages and the domain itself. `code.patch` carries it. A domain that imports anything else
  fails `pnpm lint` from then on: move the import behind a port, or widen the list on purpose.
- **A project can follow a company,** `lore new --company <address>` or the default of `lore company use`
  (`docs/company.md`). Its `.lore/config.json` then holds `company`, the company's Git address and the commit its
  rules came from, and `.lore/company/` holds the company's rules beside Lore's. A project without a company
  changes in nothing.
- **`lore sync` replaces `lore upgrade`.** It does what the upgrade did, and commits it on a branch of its own,
  `lore/sync-<version>`, so the work tree must be clean and there is no `--force`. The report and the prompt are in
  `.lore/sync/`, which each sync replaces; `.lore/upgrades/` leaves with the old `.lore/`, and Git keeps it. A
  project of a company's syncs to the company's latest rules (`docs/company.md`).
- **`.lore/` is checked.** Lore writes `.lore/SHA256SUMS` beside it, and `.github/workflows/lore.yml`, which
  `code.patch` carries: each pull request fails when a file of `.lore/` (but `config.json`) was edited, added or
  removed by hand. Before syncing, move what the team changed in `.lore/` into `.context/`, as
  `.lore/core/context.md` says; the sync's report lists it too. A rule of `.context/` that replaces one of `.lore/`
  says so on a line of its own, `Replaces .lore/<path>: <why>`, which `lore check` lists.

### 1.6.0

A company's own templates. Nothing Lore's templates or rules ship changes, so a project that follows no company syncs
to the same code and the same `.lore/`.

- **A project of a company's receives the company's templates.** A company keeps files of its own in
  `.lore/templates/<template>/`, laid on Lore's templates before the features are cut (`docs/company.md`). `lore new`
  and `lore add` write them, and `lore sync` carries what they changed in the same `code.patch`, even when Lore's
  version stays the same. A company without templates changes nothing in its projects.
- **In the company's repository,** `lore check` names what cannot be laid on Lore's templates, `lore company verify`
  generates and verifies a project for each preset, or each template the company changes, and `lore decide` and
  `lore company projects` arrive. The workflow `lore company init` writes runs `lore check` and
  `lore company verify`; a company that already has `.github/workflows/lore.yml` keeps its own, and adds the job by
  hand from a new company's.
- **Lore installs through npm alone,** `npm install --global @leonardfreitas/lore`. Lore Desktop and the install
  scripts are gone, and `lore self-update` updates through npm.

### 1.7.0

Several APIs in a workspace. A project of one API syncs to nearly the same code and the same `.lore/`, as the last
item says.

- **An API after the first is a basic API:** `--app billing=api` in `lore new`, `lore add api billing` in a workspace,
  and `apps` in a preset. It is the `api` template with sign-in cut, and everything that rests on it: no account, no
  table, no secret. Each has its own port, its own Postgres on the next `POSTGRES_PORT`, and a Compose project named
  `<project>-<api>`. `lore db` works on the API the directory is in, else the first, and `lore clean` on every one.
- **Only the first API calls a basic API,** as `.lore/features/apis/api/wiring.md` says, which only a workspace of
  more than one API receives. A basic API answers 404 under `/api` without its `SERVICE_TOKEN`, and the first API's
  `.env` holds `<NAME>_URL` and `<NAME>_TOKEN` for each. An API after the first may not be named `api`, `database`
  or `worker`, whose keys the first API's `.env` already holds.
- **A company's `api` template** marks what rests on signing in `// lore:sign-in`, and what only a basic API has
  `// lore:basic-api` (`docs/company.md`). `lore company verify` now generates a basic API too when the company
  changes the `api` template, and fails where a company's file reaches what a basic API does not have.
- **What `code.patch` carries into an existing project** is small. MikroORM is told an API may start with no entity
  (`discovery.warnWhenNoEntities: false`). The worker's token is compared through a new `src/infra/http/bearer.ts`.
  `scripts/ports.mjs`, in every app and at the root, moves only the URLs that named the old port. Two tests are
  rewritten to hold without sign-in, `env.spec.ts` and `locale.hook.spec.ts`. A project without MCP loses the MCP
  sentence beside `WEB_ORIGIN`, and a few comments and the README's paragraph on `.env` are reworded. In `.lore/`,
  `base/monorepo/dependencies.md` says no app reads or writes another app's database, and
  `defaults/monorepo/layout.md` that `api` repeats.

### 1.8.0

Real email, through Amazon SES. A project that does not send mail syncs to the same code and the same `.lore/`.

- **Mail goes out through SES once `MAIL_FROM` is set,** in any environment, to an address or domain verified in SES,
  with `AWS_REGION` beside it; `env.ts` refuses one without the other. Unset, `LogMailer` writes each mail to the log
  as before, and production still refuses to start on it. The credentials come from the AWS chain: the role of the
  machine or function in production, `AWS_PROFILE` or the standard keys on a developer's machine, with
  `ses:SendEmail` granted. A new SES account sends only to verified addresses until it leaves the sandbox.
- **Every mail is sent as text and html.** `Mail` gains `html`, which the use cases build with `htmlOf` from the
  text, so each language's mail is still written once. A project that wrote mails of its own adds the html the same
  way, or leaves it out: the text alone still sends.
- **What `code.patch` carries:** `SesMailer`, `mail-html.ts`, the port, the two use cases that send mail, `codes.di.ts`,
  `MAIL_FROM` and `AWS_REGION` in `env.ts` and `.env.example`, `@aws-sdk/client-sesv2` in `package.json` and the
  workspace's catalog, the README, and their tests. A project that already registered its own `Mailer` in
  `codes.di.ts` keeps it, and takes from the patch only what it wants. In `.lore/`, `features/email/api/mailer.md` is
  now neutral about the provider, and `libs/ses/api/mailer.md` says how SES fulfils it.

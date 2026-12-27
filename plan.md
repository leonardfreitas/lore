# Plan

What comes next for Lore. Written on 2026-11-12, when Prumo became Lore and moved here. Each step lists what is
already decided and what is still to ask. Open decisions are asked one at a time, with a recommendation, before
anything is written.

## Where things stand

- **One public repository:** `github.com/leonardfreitas/lore`, open source under the MIT license since 2026-12-18
  (step 5, "How Lore reaches other companies"). Its first commit is the private repository's tree at its last merge
  (`ef8ca6e`), unchanged. That repository, with pull requests #1 to #51 and the tags `v1.0.0` to `v1.4.0`, is
  `leonardfreitas/lore-archive`, private and archived; its own first commit was Prumo's tree (`leonardfreitas/prumo`,
  `ec19c30`).
- **Prumo's history** lives in `leonardfreitas/prumo` (1.0.0 and the work after it), and before it in
  `stjosephworks/prumo`, `prumo-desktop` and `prumo-site`, all archived and private.
- **Layout:**
  - `engine/` is what it does: `new`, `init`, `sync`, `check`, `add`, `db`, `clean`, `company`, `decide`.
  - `cli/` is the command over the engine; it is what an AI assistant runs.
  - `templates/` and `.lore-templates/` are the skeletons and the conventions they ship.
  - `docs/` holds what is in force.
- **npm:** the CLI is published as `@leonardfreitas/lore` when a release is tagged, and is the one way Lore installs
  and updates. Lore Desktop and the installers were removed on 2026-12-18 (step 5, "Lore Desktop removed").
- **Branches:** `main`, plus short `task/`, `fix/`, `chore/`, `docs/` and `refactor/` branches merged by pull request,
  which the owner merges; `main`'s ruleset enforces it.
- **A release** is the root `package.json` version, merged to `main` and tagged `v<version>`.
- **CI:** every pull request runs the full run, the template matrix and Windows included, and `main`'s ruleset
  takes a change only through a pull request whose `ci` check passed (2026-12-18).
- **Platforms:** macOS, Linux and Windows, all three kept.

## 0. Set up this machine

- The clone is `~/Developer/LeoFreitas/lore`. `pnpm install` at the root. `pnpm add -g ./cli` links the global `lore`
  to this clone. The global `prumo` stays linked to the `prumo` clone, beside it.
- **Never run `pnpm setup` here:** it replaced corepack's pnpm with a shim that called itself forever.
- The `prumo` clone, `~/Developer/LeoFreitas/prumo`, stays as it is while a Prumo project still has to reach 1.0.0
  with `prumo upgrade`. Old folders in `~/Developer/LeoFreitas/stjoseph/` hold the archived repositories.

## 1. Rename Prumo to Lore

**Decided (2026-11-12):**
- **Name:** Lore, everywhere.
  - The command is `lore`, a project's folder is `.lore/`, and the knowledge base is `.lore-templates/`.
  - The packages are `@lore/engine` and `@lore/cli`. Messages, error codes and comments follow.
  - The app is Lore Desktop, bundle id `io.github.leonardfreitas.lore-desktop`.
- **Repository:** this one, new and private. `leonardfreitas/prumo` is archived when this step closes.
- **Version:** Lore starts again at 1.0.0. `upgrade` reads only Lore versions, from this clone's tags, and the
  engine loses the npm path for versions before 1.0.0.
- **Prumo projects:**
  - `lore init` recognises a Prumo 1.0.0 project and turns it into a full Lore 1.0.0 project, not an adopted one.
    It renames `.prumo/` to `.lore/`, replaces the config's `prumo` key, and updates `AGENTS.md` and `CLAUDE.md`.
  - This holds because Prumo's templates and knowledge base have not changed since its tag `v1.0.0`: a Prumo 1.0.0
    project carries the code Lore 1.0.0 generates.
  - An older Prumo project is refused, with the instruction to run `prumo upgrade` first.
- **The past:** the documents say only what is in force. One line in `README.md` and `CLAUDE.md` says Lore was
  called Prumo and names the archived repositories. `docs/upgrading.md` starts again with one section, Lore 1.0.0.
- **The Desktop's data:** Electron keeps it in a folder named for the app, so Lore Desktop opens with an empty project
  list, and no language or Node chosen. Nothing is copied over: the owner adds the projects again.
- **This machine:** the clone above, the global command `lore`, and the assistant's memory copied to this clone's
  path. The `prumo` clone stays for the transition.

**Order, one pull request at a time, none stacked:**
1. **Done:** this repository, its first commit, the clone and the memory.
2. **Done (#1):** the mechanical rename: engine, CLI, templates, knowledge base and tests.
3. **Done (#2):** the conversion: Prumo 1.0.0 projects in `lore init`, and `upgrade` without the npm path.
4. **Done (#3):** the Desktop: name, bundle id, the `repository` field, and the Squirrel `iconUrl`.
5. **Done (#4):** the documents: `CLAUDE.md`, `README.md`, `docs/`, `docs/upgrading.md` started again, and this plan.
6. **Done (2026-11-12):** the close, each with the owner's confirmation:
   - the CI's full run, started by hand: its first try failed on Windows on two test hooks' timeouts, fixed in #5,
     and the second passed all 18 jobs;
   - tag `v1.0.0` here, on `ffa6cbf`;
   - `pnpm add -g ./cli` in this clone;
   - archive `leonardfreitas/prumo`.

**Decided along the way (2026-11-12):**
- **The conversion** changes the name in every text file Git tracks, wherever a letter does not come before it, and
  needs a clean tree or `--force`. It removes `.prumo/upgrades/`: the project starts again at Lore 1.0.0.
- **The Desktop does not convert:** adopting a Prumo folder is refused with the way to convert it.
- **The tests** point the engine at a root that names a later version, since Lore has none older than 1.0.0. The
  Desktop's upgrade tests run the real `fromTag` against a tagged clone of this repository.
- **The mark** is now Lore's own: a book with the rune ᛚ, in `build/logo.png`, which feeds the app icon and the
  sidebar; the menu bar draws its silhouette.
- **The Squirrel `iconUrl`** points at this repository: the anonymous download fails, Squirrel leaves the icon unset,
  and Windows shows its generic one. Left out, electron-winstaller would show Electron's.

**Proof:** lint, typecheck and tests in each pull request, and `pnpm smoke` where the Desktop or its packaging
changes. In pull request 3, also a real Prumo 1.0.0 project, generated by the `prumo` clone, converted by `lore init`,
then upgraded by `lore upgrade`.

## 2. `lore learn`

**Removed on 2026-12-18** (step 5, "`lore learn` removed"). What follows is how it was built.

**Decided:** it is the first new feature after the rename. It grows Lore from what each project decides.

**Shape:** it reads a project's `.context/` rules and proposes which are general enough to join Lore's knowledge
base, on a branch of this repository, for the owner to approve. It is offered in the CLI and the Desktop.

**Decided (2026-11-12):**
1. **The assistant judges,** through a prompt, as `init` and `upgrade` do: the engine gathers the files and prints the
   text, the assistant proposes, and the owner confirms each rule.
2. **It runs in Lore's clone:** the session is opened there, reads one or more projects' `.context/` and writes only
   `.lore-templates/`. The projects are only read.
3. **Only what changed since the last `learn`:** Lore's clone records, per project, the project's commit it read, and
   the record advances in the `learn`'s own pull request. The engine hands over the `.context/` files changed since
   that commit, every file the first time, so a rule the owner turned down is not proposed again.
4. **A promoted rule lands where it fits:** in an existing document of the area its subject belongs to, or in a new
   one when none covers the subject. Never a new area, which needs the engine (`areasFor`) and is a decision of its
   own.
5. **A rule that contradicts `.lore/`** is a proposal to change Lore's rule, shown apart from the others: which rule it
   replaces, and whether the templates change with it, when the rule describes code they generate or something
   `docs/stack.md` locks.
6. **The project drops the rule at its next `upgrade`:** the upgrade prompt gains a step that compares `.context/`
   with the new `.lore/` and proposes removing what Lore now says, each removal confirmed. The rule leaves only once
   the project has Lore's version of it.
7. **The assistant makes the branch and the pull request,** as `CLAUDE.md` §11 says: a `task/` branch off `main`,
   explicit paths, a pull request the owner merges. The engine does not touch the clone's Git.
8. **The Desktop has one action for every project in its list:** the engine takes the projects whose `.context/`
   changed since their last `learn`, and the Desktop shows the prompt to paste into a session in Lore's clone. The CLI
   does the same with one or more paths.

**Order, one pull request at a time, none stacked; the documents move with each:**
1. **Done (#8):** these decisions, in this plan.
2. **Done (#9):** the engine and the CLI: `lore learn <path...>`, the record per project, the `.context/` diff and the
   prompt. The record is `learned.json` at the clone's root, keyed by the name in the project's root `package.json`
   (its folder's without one, as `init` names a project), and the engine writes it when it prints the prompt.
3. **Done (#10):** the new step in the `upgrade` prompt, in every upgrade, after the team's edits and before the checks.
4. **Done (#11):** the Desktop's action: **Learn** on the projects screen, which runs at once and shows the prompt there,
   and skips with a warning a project it cannot read, where the CLI refuses.

**Done (2026-11-12), without a release:** nothing a project receives changed since `v1.0.0`, and `add` and `clean`
work only on the version that generated a project, so a version now would make every project run an empty
`upgrade`. The next version comes with the first change to what projects receive, most likely the first `learn`
pull request that promotes a rule, whose prompt has it write that version's section in `docs/upgrading.md`.

## 3. Shelved: Claude Code inside the Desktop

**Shelved (2026-11-12):** a first version ran the real `claude` CLI in tabs on a screen of each project. It worked,
but the owner found the experience not good enough, and it was removed before merging. For now the owner opens a
project in VS Code, from the project screen, and uses the Claude extension there. How to integrate Claude in a way
that makes more sense is to be thought through again.

**What Anthropic's documentation allows (code.claude.com, read 2026-11-12),** the starting point of any next attempt:
- The Agent SDK overview: unless previously approved, Anthropic does not allow third-party developers to offer
  claude.ai login or rate limits for their products, including agents built on the Agent SDK; they use API keys.
- Legal and compliance: OAuth sign-in is for ordinary use of Claude Code and Anthropic's own applications; developers
  may not offer Claude.ai login in their applications or collect, store or intermediate its credentials. That does not
  prevent a person from signing in to the unmodified Claude Code binary with their own subscription.
- So the Agent SDK on a subscription is not documented as allowed, and on an API key it is billed per use. Running the
  unmodified `claude` CLI, signed in by its own flow, is allowed.

## 4. What the first `lore learn` brought

**Read (2026-11-12):** the `.context/` of `lemos` and `vicentelemos-chat`, the only projects on this machine with
rules of their own. Both are still Prumo projects, at 0.6.1 and 0.10.0, so `learn` read copies of them with `.prumo/`
renamed, and the projects were not touched. `learned.json` records the commits it read, which are the projects' own.

**Promoted to the knowledge base, in the `learn` pull request:** `api/authorization.md`, publishing after the
commit and idempotency in `database/transactions.md`, calendar dates and time zones in `database/entities.md` and
`docs/stack.md`, and working documents in `core/context.md`. `docs/upgrading.md` lists them under 1.1.0.

**Decided, each a pull request of its own, with its code and its rule together:**
1. **Done:** **account and session checked on every request,** not only the access token's signature: a disabled account or
   an ended session stops at the next request. Both projects needed it. `auth.hook.ts` reads the account and the
   session, and `api/auth.md` loses the rationale that only fifteen minutes bound a token; it also closes the gap
   `multi-tenancy/isolation.md` describes.
2. **Done:** **change your own password,** for every project with password sign-in: the current password is asked, a new one
   equal to it is refused, and every other session ends while the current one stays. Both projects wrote it.
3. **Staff-managed accounts,** a new axis `lore new` asks, as it asks for email and social sign-in: no public
   sign-up, the first admin made by a CLI command, accounts created by staff with a temporary password, disable and
   enable in place of delete, and an admin who cannot disable or demote themselves. Both projects built it. Its
   decisions are open, among them where the change of a temporary password is required: `lemos` requires it in the
   clients, `vicentelemos-chat` in the API.

   **Decided (2026-11-13),** after rereading both projects:
   1. **`lore new --accounts self` or `--accounts staff`,** `self` the default and what projects do today. With
      `staff`, a project signs in by password alone: no public sign-up, no code sign-in and no social sign-in, since
      each of those creates an account by itself. Email verification and password reset by email stay possible.
   2. **The first admin comes from a command of the API,** `pnpm --filter api user:create-admin <email>`, which prints a
      temporary password once, refuses an email that has an account, and makes another admin whenever access is lost.
   3. **Roles that add up:** a list per user, and one map from role to permissions in the domain. The template has
      `admin`, with `users:manage`, and `member`; a project adds its own. The API checks a permission, never a role.
   4. **A temporary password, generated and shown once** to the admin who created or reset the account, never kept in
      clear. **The API requires its change:** with it, every protected route answers 403
      `password_change_required`, but the change of password, the session and sign-out. The change is the route that
      exists, which asks for the current password the person just typed.
   5. **Disable in place of delete:** `disabledAt` on the user; a disabled account signs in as a wrong password does,
      and disabling it revokes its sessions, so its next request is refused. Deleting one's own account goes.
   6. **An admin cannot disable themselves or drop their own `admin`,** refused with a named 422 and not offered on
      their own row. Another admin can.
   7. **Managing the staff is a screen of the web apps,** `/users`, for whoever has `users:manage`. Every client,
      mobile included, gets the screen that changes a temporary password.

   **Order, one pull request at a time:** these decisions; the API and the engine (the `--accounts` question and what
   it cuts, roles and permissions, the user's new columns in a migration of their own, `user:create-admin`, the routes
   that manage users, the 403 in the hook); the clients (`/users` on the three webs, the change of a temporary
   password everywhere); version 1.3.0.

   **Done (2026-11-13):** the API and the engine, with the clients losing sign-up and deleting one's own account in a
   project of the staff, and the `staff/` area. Settled while building it: an account the staff open has its email
   confirmed, since they vouch for the address and hand the password over themselves; the routes that manage
   accounts are `/api/v1/users`, beside `/me`; a temporary password is four groups of four characters, without the
   ones a person misreads; and the session tells a client the account's `permissions` and `mustChangePassword`.

   **Done (2026-11-13):** the clients. Every client replaces a temporary password before anything else (Vite by a
   `/change-password` route, the others in their signed-in area), each web app has `/users`, and Lore Desktop asks
   who opens the accounts.
4. **Done:** **production refuses to boot on development stand-ins:** a log adapter in place of sending email or texts,
   a value from `.env.example` that begins with `replace-`, and a public URL without https, loopback excepted.
   `env.ts` refuses the values, `codes.di.ts` the log adapters, and `email/mailer.md` and `phone/text-messages.md`
   move the check from review to the boot. The template has no endpoint override, so there is none to refuse.
5. **Workers and other entry points beside the HTTP server,** not one rigid rule: a worker may be an AWS Lambda or a
   process on a VPS, and each kind gets its convention and an example. A Lambda follows the structure and the
   deployment, `deploy.sh` included, of the owner's `notification-api`, `notification-worker` and
   `podcast-sync-worker` (in `~/Developer/Tabella/BASE/`), in TypeScript. Both projects needed a worker; `lemos`
   wrote its own convention because Lore had none.

   **Decided (2026-11-13),** after studying those three projects: AWS SAM, a `template.yaml` with parameters per
   environment and secrets `NoEcho`, thin handlers over services, sample events for a local run, and a
   `deploy.sh <environment>` that loads `.env.<environment>` with `set -a`, requires every parameter, quotes each
   value for SAM and deploys the stack `<project>-<environment>`.
   1. **A type of its own,** `worker`, with a runnable template in two kinds, `worker:lambda` and `worker:vps`, as
      `web:next` is a kind of web: in `lore new` and `lore add`, with an area in `.lore/`, proved by `verify.mjs` up
      to its build. The deployment itself stays outside CI, which has no AWS account.
   2. **Through the API, always:** a worker holds no database credential and calls internal routes of the API. The
      rules stay in one place, and a scaling Lambda cannot spend Postgres's connections. Corrected while building it:
      the worker has a small client of its own, `src/api.ts`, since the contract package is the clients' (React
      Query, a person's sign-in) and exists only beside a web or a mobile app.
   3. **The Lambda:** `nodejs24.x` (supported to April 2028; `nodejs26.x` is a preview AWS says to keep out of
      production), bundled with esbuild as ESM, esbuild pinned in the worker, the default x86_64. Corrected while
      building it: `pnpm build` bundles into `dist/` and `deploy.sh` runs `sam deploy` on it, because `sam build`'s
      esbuild builder installs with npm, which refuses the workspace's `catalog:` versions.
   4. **The VPS, a pattern of Lore's own,** since the owner has none: a long-running Node process that runs jobs on
      cron expressions with `croner`, never one over itself, switched on and off by a variable as the Lambda's
      `ScheduleState`; in Docker, with a Dockerfile and a `compose.yml` restarting it, and a `deploy.sh <environment>`
      that loads its `.env`, requires every variable, copies the app to the host over SSH and runs
      `docker compose up -d --build` there. No queue: work that needs one goes to a Lambda with SQS.
   5. **Only in a workspace with an API,** as `apps/<name>`; `lore add worker:lambda <name>` grows one that exists.
   6. **The API's internal routes:** `WORKER_TOKEN` in its env, routes under `/api/internal/*`, a bearer compared in
      constant time, and 404 without it, so the routes are not advertised. Corrected while building it: every API
      carries them, `WORKER_TOKEN` optional, since `lore add` cannot rewrite a team's `app.ts` and an upgraded project
      needs them to take a worker.
   7. **The example job is real:** `POST /api/internal/sessions/prune` deletes the sessions long expired or revoked,
      and each worker calls it daily. Fanning out through SQS with a dead-letter queue, as `podcast-sync-worker`
      does, is a document in the worker's area until a project needs it.

   **Order, one pull request at a time:** these decisions; **done:** the API's internal routes and the prune together
   with the `worker` type and the `worker:lambda` template, its areas, `lore new`, `lore add`, `verify.mjs` and the
   CI's `everything` entry, joined so each end of the call is proved against the other; **done:** the `worker:vps`
   template, with its area, an image built by `verify.mjs` and the CI's `by-code` entry; version 1.2.0.

**Released as 1.1.0 (2026-11-13),** tagged `v1.1.0` on `49d3b3d` after the CI's full run passed all 18 jobs: the four
documents, items 1, 2 and 4, and a fix `lore upgrade` needed for its first release with code in it, formatting its
references with the project's own Biome. A real Lore 1.0.0 workspace upgraded to it, applied the whole `code.patch`
and passed `verify.mjs`. Item 3 waits for its open decisions.

**Released as 1.2.0 (2026-11-13),** tagged `v1.2.0` on `8fc5ca9` after the CI's full run passed all 18 jobs, on its
third try: the first two timed out generating whole projects on Windows, and the CLI's tests now get ninety seconds.
It carries item 5, workers on Lambda and on a host of their own, the API's internal routes with the prune of ended
sessions, and the lint warnings no combination of features leaves any more. A real Lore 1.1.0 workspace upgraded to
it, applied the whole `code.patch`, took a worker with `lore add worker:lambda` and passed `verify.mjs`.

**Released as 1.3.0 (2026-11-13),** tagged `v1.3.0` on `874e4bc` after the CI's full run passed all 19 jobs, the
new `staff` project among them. It carries item 3, accounts the staff open: `lore new --accounts staff`, roles mapped
to permissions, a temporary password the API requires replaced, disabling in place of deleting, `user:create-admin`,
`/users` on the web apps, and the question in Lore Desktop. A real Lore 1.2.0 workspace upgraded to it, applied the
whole `code.patch` and passed `verify.mjs`. Every item of step 4 is done.

**Released as 1.4.0 (2026-12-07),** tagged `v1.4.0` on `295e5c5`: the installer and Lore's own update, the security
fixes the review of 1.3.0 asked for, and a clone over HTTPS. The CI's full run passed all 22 jobs on the release
branch; the HTTPS change came after it, proved by a real install from GitHub. It closes the phase in which Lore's
rules were its owner's alone.

**Not promoted, from one project only:** ascending pagination for lists read in arrival order, receiving webhooks,
a shared `packages/ui` in a workspace, a lockout per email after wrong passwords, and the states of a list with
semantic colour tokens. A second project that writes one of them is the reason to bring it back.

## 5. Lore for a company's decisions

**The turn (2026-12-07):** Lore stops growing towards a framework. A company uses it for two things: to create a
project from its own choices, and to decide, document and share its technical rules, in a private repository of its
own organization that every project draws from. What was built stays, except what the Desktop does to run projects.

**Decided (2026-12-07):**
1. **Five layers.** In the company's repository, the first four sit in `lore/`, which is Lore's and nobody edits:
   - `lore/base/`: the architecture, naming no library. Locked: no company and no project replaces it.
   - `lore/defaults/`: details that name no library either, such as names, formats and limits. One holds until the
     company writes its own.
   - `lore/libs/<lib>/`: how a library fulfils the base.
   - `lore/features/<feature>/`: how what Lore generates works (sign-in, codes, staff accounts, MCP, languages, workers),
     for a project that has it. A company replaces one in `company/features/`, as it does a default.
   - `company/`: the company's rules and decisions.

   Beside them, `presets/` holds the company's answers to `lore new`.
2. **A library Lore does not cover** is the company's to write, in `company/libs/<lib>/`, following an outline per kind
   of library (an ORM, an HTTP framework, forms) with the points of the base it must answer. `lore check` names the
   ones left unanswered.
3. **A project receives one resolved `.lore/`:** only the rules in force, for the libraries it uses, with the index
   saying where each came from. A file of `company/` takes the place of the default at the same path, so a project
   never holds two rules that disagree.
4. **`.context/` stays in the project** and holds what is the project's alone, so it changes in the pull request that
   changes the code. It may replace a default or a company's rule, giving the reason, and never the base. The
   company's repository lists its projects and shows what each decided.
5. **A decision and a rule are two documents.** The rule says what holds today, in the shape every document has, and is
   what an assistant reads. The decision keeps why, the alternatives, who and when, for people. Its pull request is
   the discussion, and the merge the approval.
6. **`lore sync` is the one command that brings what is new:** Lore's into the company's repository, the company's into
   a project. It writes to a branch, with what changed and why, and a person reviews it. It takes over what
   `lore upgrade` does for the rules.
7. **`lore check`, in a project's CI,** names a project behind its company, a file of Lore's edited by hand, and an
   exception without a reason. An exception many projects make says the rule is wrong, and goes back to the company as
   a decision. Narrowed in item 6: the CI checks only the files edited by hand, and the rest runs
   on a person's machine.
8. **`lore new` keeps its form,** filled in from the company's presets. A library with rules and no template is not
   offered until it has one.
9. **The Desktop loses** running apps, ports, the database and the terminal. It becomes where a team reads the rules,
   proposes decisions, and sees which projects are behind or have exceptions. Reversed on 2026-12-18: the Desktop is
   removed, and those two go to the CLI (below, "Lore Desktop removed").
10. **Proved first with a team of the owner's and two real projects,** before anyone else's.

**Found while deciding:**
- Nearly every document of `.lore-templates/` mixes the architecture with a library, so each has to be split.
- The rule the base rests on, that the domain imports neither the ORM nor the HTTP framework, is checked by review
  alone (`api/structure.md`). It needs an automatic check.

**Templates of a company's own, decided on 2026-12-18.** A company shapes the code `lore new` writes, not only the
rules:
1. **Files on top of Lore's skeleton,** never a skeleton of the company's: a file at the path of one of Lore's replaces
   it, and a file with a new path is added. Lore's features, `verify.mjs` and `lore sync` keep holding, and the rules
   keep describing the code. A whole skeleton of a company's own, another framework for one, waits until a company
   asks for it.
2. **They sit in `.lore/templates/<template>/`,** beside `decisions/`, `presets/` and `projects/`, under the names of
   Lore's `templates/`: `api`, `mobile`, `web-astro`, `web-next`, `web-vite`, `worker-lambda`, `worker-vps` and
   `workspace`. Outside `company/`, they are code `lore new` writes, never rules copied into a project's `.lore/`.
3. **They are laid on after Lore's skeleton is copied and before the features are cut,** so a company's file may use the
   same `// lore:<feature>` markers, and the single-language inliner reads it as it reads Lore's.
4. **They are proved.** `lore check` in the company's repository names a template Lore does not have, a marker left
   open and a feature that does not exist. `lore company verify` generates a project for each preset with the company's
   files and runs `verify.mjs` on it, which the npm package then ships; without presets, each template the company
   changes, alone and with every feature. The workflow `lore company init` writes runs both, with Lore from npm.
5. **`lore sync` carries them into a project,** in the same `.lore/sync/code.patch`: its references are Lore with the
   company's templates, the old one at the commit the project follows and the new one at the main branch's latest,
   even when Lore's version is the same. `lore add` grows a project with the templates of the commit it follows. In
   the company's repository, `SYNC.md` names each file of the company's that replaces one of Lore's that changed, as it
   does for a rule.
6. **They stay outside `.lore/SHA256SUMS`,** as `company/` does: people edit them.
7. **The Desktop does not change.** Its decision prompt names `.lore/templates/` beside the rules, so a decision that
   changes a template changes it in the same pull request.

   **Order, one pull request at a time:**
   1. **Done:** these decisions.
   2. **Done:** `lore new` and `lore add` lay the company's templates on, and `lore check` checks them in the
      company's repository.
   3. **Done:** `lore sync`, in a project and in the company's repository. The decision prompt became `lore decide`'s
      when the Desktop was removed, and names `.lore/templates/` since #13.
   4. **Done:** `lore company verify`, `verify.mjs` in the npm package, and the workflow `lore company init` writes.
      What a preset leaves out is answered with every feature; without presets, the `workspace` template is proved
      by an API and a web app, and a worker's beside an API.

**How Lore reaches other companies, decided on 2026-12-18:**
1. **Any company, as open source.** This replaces the private Lore of 2026-11-11: anyone may use it.
2. **A new public repository with the same name and a clean history:** one commit, the tree of the last private merge,
   authored with GitHub's noreply address. The private repository is `leonardfreitas/lore-archive`, archived.
3. **The MIT license.**
4. **The installer stays the way in,** now with no account needed: it clones the public repository at its latest
   release tag. No registry, and the Desktop is still built on the machine.
5. **Issues and pull requests are welcome, and the owner decides and merges,** as `CONTRIBUTING.md` says.

**The CLI on npm, decided on 2026-12-18.** It reverses "no registry" in decision 4 above, to make installing simpler:
1. **The package is `@leonardfreitas/lore`;** the command stays `lore`. The unscoped `lore` was taken.
2. **Without a clone,** `lore sync` takes an earlier version's CLI from npm, which holds every version from 1.5.0 on, and
   from the clone's tag before it, which the npm package alone cannot do; `lore learn` needs a clone; `lore
   self-update` goes through npm.
3. **CI publishes on a release tag,** through npm's trusted publishing: no token, with provenance. The first version is
   published by hand by the owner, after which the package is set to trust `publish.yml`.
4. **One `lore`, npm's:** the installer keeps cloning and building the Desktop, and installs the command as that npm
   package, packed from the same release, in place of its own launcher.

**`lore learn` removed, decided on 2026-12-18.** It fed Lore's own knowledge base from its owner's projects, which
serves no other company: a company's rules grow through the decisions its repository takes, from the Company screen.
It was also the one command the npm package could not run. The command, the Desktop's **Learn**, `learned.json` and
the installers' carrying of it go; the owner brings a project's rule into Lore by hand, with an assistant in the clone.
Whether a company may lock a rule (not for now) and the code half of `lore upgrade` (`lore sync` does it) were
decided in item 6.

**Lore Desktop removed, decided on 2026-12-18.** It reverses item 9 above. After the cut of item 7, the Desktop did
little the CLI does not: it created and adopted projects, as `lore new` and `lore init` do, showed the company's rules,
which its repository shows, and checked projects, as `lore check` does. Lore's user is an assistant in a terminal, and
its owner works in an editor with one. What it cost was large: the installers exist to build it, its native modules
need the machine's SDK, it updates itself in two steps, and it is half of the CI.
1. **What only the Desktop did goes to the CLI first:**
   - `lore decide`, in a working copy of the company's repository, proposes a decision as the Company screen did:
     `--title`, `--decided`, `--options`, `--why` and `--rules`, asked in a terminal when left out. It writes the
     decision on a branch of its own and prints the prompt for the assistant, which names `.lore/templates/` beside
     the rules, as item 7 of the templates says of the Desktop's.
   - `lore company projects`, in the company's repository, reads `.lore/projects/`, clones each project shallowly with
     the person's own `git`, as `lore company use` does, and checks it: behind the company, not listed, and its
     exceptions, those several projects make set apart, since they say a rule is wrong (item 7 above).
2. **Then the Desktop goes,** with what exists for it: `desktop/`, the installers, the CI's installer and Desktop jobs,
   and Lore's own update in two steps. Lore installs and updates through npm alone, and `lore sync` finds a version
   before 1.5.0 only in a clone of Lore's repository it runs from.

   **Order, one pull request at a time:**
   1. **Done:** these decisions.
   2. **Done:** `lore decide` and `lore company projects`.
   3. **Done:** the Desktop and the installers removed, with every document that names them. The CI's Windows job
      installs and runs the npm package in place of the installer's job.

**Order, one pull request at a time:**
1. **Done:** these decisions.
2. **Done:** which existing rule is base, default, library or feature, approved as a list before any document is
   split.

   **The base, approved on 2026-12-07.** No company and no project makes an exception to these:
   1. The domain imports neither the ORM, nor the HTTP framework, nor the infrastructure.
   2. Everything outside (the database, mail, texts, providers) sits behind a port the domain defines.
   3. A use case does one thing, and an edge (a route, an MCP tool, a job) only calls one use case.
   4. One module per subject, which another reaches only through its use cases, with no cycle.
   5. Only a repository queries the database, with a method named for each question.
   6. The domain throws errors with names of their own, translated to HTTP in one place.
   7. Every input is validated at the edge, and every output has a declared shape: an entity never leaves whole.
   8. A transaction opens in the use case, with no network call inside. An event leaves after the commit, and receiving
      anything twice does no harm.
   9. Every migration works with the previous release's code, and runs before the deploy, never when the application
      starts.
   10. Every route is protected by default, and a public one says so.
   11. What a person may not see answers as if it did not exist, and the code checks a permission, never a role's name.
   12. In a multi-tenant project, the tenant comes from the session, never from the client.
   13. A secret never reaches a client, a log or Git. Configuration is validated on starting, and read in one place.
   14. Neither the database nor a library's class is mocked: a fake stands in for the port, and the adapter is tested
       against the real service.
   15. A client is organised by feature, and speaks to the API through one contract.
   16. An app never depends on another app.

   A rule entered the base only if, ignored by a company with other libraries and other tastes, it would no longer be
   Lore's architecture. When in doubt it is a default: promoting one later is easy, and taking a rule out of the base is
   not.

   **Which libraries the domain may import** is a default, not the base: today `zod` and `tsyringe`. The check on rule 1
   reads that list.

   **Where each part of today's documents goes.** The numbers are the base's. `core/context.md` and `core/adoption.md`
   say how `.lore/` and `.context/` work, so they stay Lore's own and always ship.

   | Document | Base | Defaults | Libraries | Feature |
   |---|---|---|---|---|
   | `core/context.md` |  |  |  | Lore itself |
   | `core/adoption.md` |  |  |  | Lore itself |
   | `core/conventions.md` |  | file names, comments |  | languages |
   | `core/git.md` |  | branches and their flow |  |  |
   | `core/testing.md` | 14 | where tests live, coverage | vitest, jest, tanstack-query, postgres |  |
   | `core/tooling.md` |  | the Git hooks | typescript, biome, swc, tsyringe, shadcn |  |
   | `api/auth.md` | 10, 13 |  | jose, argon2, fastify | auth |
   | `api/authorization.md` | 11 |  |  | staff |
   | `api/config.md` | 13 | `.env.example`, `replace-` | zod, fastify |  |
   | `api/errors.md` | 6 | Problem Details, the kinds and their statuses | fastify, zod |  |
   | `api/internal-routes.md` | 3 |  | fastify | workers |
   | `api/languages.md` |  |  | zod, pnpm | languages |
   | `api/logging.md` | 13 | JSON to stdout, the levels, no bodies | fastify |  |
   | `api/observability.md` |  | two health routes, no service installed | fastify, mikroorm, sentry |  |
   | `api/pagination.md` |  | by cursor | zod |  |
   | `api/routes.md` | 3, 7 | addresses, verbs, statuses, DTO names | fastify, zod |  |
   | `api/structure.md` | 1, 2, 3, 4 | folders and suffixes | tsyringe, mikroorm, zod |  |
   | `client/data.md` | 15 | types by hand, one error type | tanstack-query, expo |  |
   | `client/forms.md` |  | where an error shows | react-hook-form, zod |  |
   | `client/languages.md` |  |  | react, zod | languages |
   | `codes/codes.md` |  |  |  | codes |
   | `database/entities.md` | 1 | keys, names, types, time, indexes, foreign keys | mikroorm, postgres |  |
   | `database/migrations.md` | 9 | no `down`, data apart from DDL | mikroorm |  |
   | `database/queries.md` | 5 |  | mikroorm |  |
   | `database/testing.md` | 14 | factories, truncating | testcontainers, vitest, mikroorm, postgres |  |
   | `database/transactions.md` | 8 | isolation, no retry | mikroorm |  |
   | `email/codes.md` |  |  |  | codes |
   | `email/mailer.md` | 2 |  |  | email |
   | `i18n/languages.md` |  |  |  | languages |
   | `mcp/server.md` | 3, 7 |  | mcp-sdk | mcp |
   | `mobile/components.md` |  | when to extract a component | nativewind |  |
   | `mobile/config.md` | 13 |  | expo |  |
   | `mobile/languages.md` |  |  | expo, mmkv | languages |
   | `mobile/routing.md` | 10 |  | expo |  |
   | `mobile/storage.md` | 13 | what leaves on signing out | mmkv, expo, tanstack-query |  |
   | `mobile/structure.md` | 15 | folders | expo, react |  |
   | `monorepo/dependencies.md` | 16 |  | pnpm |  |
   | `monorepo/layout.md` | 15, 16 | names, when a package is made | pnpm |  |
   | `monorepo/tasks.md` |  | scripts and ports | pnpm, typescript, biome |  |
   | `multi-tenancy/client.md` | 12 |  | tanstack-query | tenancy |
   | `multi-tenancy/isolation.md` | 12 |  | mikroorm, postgres | tenancy |
   | `phone/codes.md` |  |  | libphonenumber | codes |
   | `phone/text-messages.md` | 2 |  |  | phone |
   | `social/sign-in.md` |  |  | openid-client, jose, expo | social |
   | `staff/accounts.md` | 11 |  |  | staff |
   | `web/components.md` |  | when to extract a component | shadcn, tailwind |  |
   | `web-vite/languages.md` |  |  | vite | languages |
   | `web-vite/routing.md` | 10 |  | tanstack-router, tanstack-query |  |
   | `web-vite/structure.md` | 15 | folders | vite, react, shadcn |  |
   | `web-next/languages.md` |  |  | next | languages |
   | `web-next/rendering.md` |  | public and signed-in pages | next, tanstack-query |  |
   | `web-next/structure.md` | 15 | folders | next, shadcn, tailwind |  |
   | `web-astro/languages.md` |  |  | astro | languages |
   | `web-astro/rendering.md` |  | public and signed-in pages | astro, react, tanstack-query |  |
   | `web-astro/structure.md` | 15 | folders | astro, shadcn, tailwind |  |
   | `worker/worker.md` | 3, 8 |  |  | workers |
   | `worker-lambda/deploying.md` |  |  | aws-sam, esbuild | workers |
   | `worker-vps/deploying.md` |  |  | croner, docker | workers |

3. The split, and the check on what the domain imports. **The pilot:** `database/` split into its layers, the engine
   copying an area by its parts, and Biome's `noRestrictedImports` holding the base's first rule. The other areas follow
   once the pilot's shape is approved.

   **Decided on 2026-12-10, once the pilot was approved:**
   - **A feature's files sit at `features/<feature>/<area>/`,** the shape of `libs/`. The areas become the types and
     what every type shares (`core`, `api`, `database`, `client`, `web`, `mobile`, `worker`, `monorepo`), and an area
     that was a feature (`codes/`, `staff/`, `social/` and the rest) becomes that feature's folder in each.
   - **A feature's document stays whole,** with the libraries its code uses named inside. Only its part of the base
     leaves it, for `base/`. A company replaces the whole feature.
   - **A library's file may fulfil a default as well as a rule of the base,** repeating its path: `pagination.md` has no
     base, and Zod's schema for it sits at `libs/zod/api/pagination.md`.

   - **A web framework is a library, not an area** (decided with the clients): `web-vite/`, `web-next/` and
     `web-astro/` become `libs/vite/`, `libs/next/` and `libs/astro/` under `client/` and `web/`, so a company building on
     another framework writes its files without the engine knowing it. A library's file may fulfil a feature's rule, and
     ships only beside it: a framework's `languages.md` comes only with several languages. `worker-lambda/` and
     `worker-vps/` follow the same way.

   - **The base's rule on tenants is marked,** as a feature is in a document: `base/api/authorization.md` and
     `base/client/data.md` say that the tenant comes from the session only to a multi-tenant project, and the rest of
     tenancy is the feature `features/tenancy/`. Every other part of the base that a feature document held was
     already in the base (ports, one use case per edge, receiving twice), so those documents moved whole.

   **In order:** `core/` and `api/`, with the engine choosing a project's features and libraries (#42); then the
   clients (#43); then the monorepo, the workers and the areas that become features (#44). Every area is split.

4. The company's repository: its format, how it is created, and how Lore connects to it.

   **Decided on 2026-12-15:**
   1. **A company is optional.** Without one, a project receives Lore's rules as it does today; with one, the
      company's on top.
   2. **`lore company init <folder>`** writes the repository into a local folder and runs `git init`. Creating the
      remote and pushing are the person's, so no host is assumed.
   3. **Everything sits in the company repository's `.lore/`**, as in a project: `.lore/lore/` (Lore's four layers,
      which nobody edits), `.lore/company/`, `.lore/presets/`, `.lore/decisions/` and `.lore/projects/`. The root is
      left to the company.
   4. **`.lore/company/` repeats Lore's layers but the base:** `defaults/<area>/`, `features/<feature>/<area>/` and
      `libs/<lib>/<area>/`. A file with the name of one of Lore's takes its place; a new name is a new rule of the
      company's. To a project, a company's rule is a default: it may replace one, with a reason, and never the base.
   5. **A decision is a file of its own,** `.lore/decisions/<YYYY-MM-DD>-<subject>.md`, naming the rules it changes.
      A date, not a number, so two pull requests open at once never claim the same one.
   6. **A preset** is `.lore/presets/<name>.json`, with the fields of a project's `.lore/config.json`. It may be
      partial: what it leaves out, `lore new` asks.
   7. **A project** is `.lore/projects/<name>.json`, holding its Git address. What it decided is read from its own
      repository when someone asks, never copied into the company's.
   8. **Lore finds a company by its Git address.** A project records it in its `.lore/config.json`; Lore keeps a
      clone, fetched with the person's own `git`, beside where it is installed: `${XDG_DATA_HOME:-~/.local/share}/
      lore-companies/` on macOS and Linux, `%LOCALAPPDATA%\Lore\companies\` on Windows, or `LORE_COMPANIES`. Before a
      project exists, `--company <address>` names one, or `lore company use <address>` sets the default.
   9. **A project follows a commit of its company,** recorded in its `.lore/config.json`. Every merge is an approved
      decision, so every merge is a version; `lore sync` moves the commit, and `lore check` says when the company's
      main branch is ahead.
   10. **The company's `.lore/config.json`** holds `lore`, the version `.lore/lore/` came from, and `company`, its
       name, which also tells Lore the folder is a company's.

   **Built:** the format (`docs/company.md`), `lore company init` and `lore company use`. A project recording its
   company, and `lore new` drawing from it, are item 5.
5. `lore new` drawing from it.

   **Decided on 2026-12-16:**
   1. **A company's file keeps its path in the project,** `.lore/company/defaults/api/pagination.md`, and the file of
      Lore's it replaces does not arrive. Where a rule came from is in its path.
   2. **A company replaces file by file,** in a feature as in a default or a library: `company/features/auth/api/
      auth.md` replaces only Lore's `auth.md` for the API, and the client's stays Lore's.
   3. **A company whose `.lore/lore/` is of another version than the installed Lore is refused,** saying both
      versions: the project's code comes from the installed Lore, and its rules must describe that code.
   4. **`lore new` fetches the company first.** When the fetch fails, it generates from the clone it has and says
      which commit it used.
   5. **A preset is chosen with `--preset <name>`,** or, in a terminal, from the company's presets, "none" among them,
      before any other question. A flag given beside a preset wins over it. Without a terminal, no `--preset` means
      none.
   6. **`lore new` ends by naming the file the company's `.lore/projects/` needs,** to add by pull request once the
      project has a Git address; `lore check` will name a project that follows a company without being listed.

   **Built:** `lore new --company`, `--no-company` and `--preset`, the company's rules beside Lore's in the project,
   and `lore add` growing a project from the commit it recorded. `lore upgrade` refuses a project of a company's
   until `lore sync` moves it; the Desktop draws from a company since item 7.
6. `lore sync` and `lore check`.

   **Decided on 2026-12-17:**
   1. **Two pull requests:** `lore sync`, both ways, then `lore check`, whose questions are its own.
   2. **`lore sync` writes to a local branch and commits there,** in the company's repository as in a project. Pushing
      and opening the pull request are the person's, so no host is assumed.
   3. **A project's sync does both halves:** it renews `.lore/` from its company and, when the company's Lore is
      another version than the project's, writes the code that changed as `code.patch`, as `lore upgrade` did.
   4. **`lore sync` replaces `lore upgrade`** for every project, with a company or without; `lore upgrade` is gone, and
      the Desktop's button runs the sync.
   5. **A project syncs to its company's main branch as fetched then.** A failed fetch is refused: bringing what is
      new is the command's whole purpose.
   6. **A project's sync writes a report and a prompt:** the rules that changed, the company's decisions since the
      commit it followed, quoted, and the request to bring the code in line with them.

   **Built (sync):** `lore sync` in a project and in a company's repository, on `lore/sync-<…>` branches; the report
   and prompt in `.lore/sync/`, which replaces `.lore/upgrades/`; `lore new --company-revision`, with which an older
   version rebuilds what a project of a company's was given; the Desktop's button. `lore check` is the next pull
   request.

   **Decided on 2026-12-17, for `lore check`:**
   1. **A project's CI checks only what needs neither Lore nor the company,** both private: `lore new`, `lore add` and
      `lore sync` write `.lore/SHA256SUMS`, and the CI runs `sha256sum`, with no secret. The rest of the check runs
      on a person's machine, and the Desktop of item 7 shows it. This narrows the seventh decision of 2026-12-07.
   2. **A file of `.lore/` edited by hand** is told against those sums, never by generating the project again.
   3. **Only a file edited by hand fails** `lore check`. A project behind its company, missing from its list, or with
      an exception to the base or without a reason, is a warning: each waits on someone or on a moment, and a check
      that fails for it is soon ignored.
   4. **An exception is a line of `.context/`, `Replaces .lore/<path>: <why>`,** now required. The check lists them
      all, and warns of one that replaces the base, names a file `.lore/` no longer holds, or gives no reason. A
      program does not judge a reason.
   5. **A company does not lock a rule of its own,** for now: to a project, a company's rule stays a default. Locking
      later is easy, and unlocking what projects rely on is not.
   6. **A project missing from its company's list** is told by its `origin` address, SSH and HTTPS alike, against the
      `repository` of each file of the company's `.lore/projects/`.
   7. **In a company's repository** the same sums cover `.lore/lore/`, with the same CI step.

   **Built (check):** `lore check`, `.lore/SHA256SUMS` and `.github/workflows/lore.yml`, in a project and in a
   company's repository; `config.json`, where a project adds its languages, is not summed.
7. The smaller Desktop, and then its screens for decisions.

   **Decided on 2026-12-17:**
   1. **Three pull requests:** the cut; then the Desktop drawing from a company and showing `lore check`; then the
      screens for decisions, whose questions are their own.
   2. **Everything that runs a process leaves:** the apps, their terminals and ports, the database and Docker, the
      tray and menu bar icon, the checks panel, the MCP panel, the Expo QR code, and running apps from ⌘K, which keeps
      only going to a screen or a project. The machine's checks no longer show Docker, which only the database needed.
   3. **A project's screen lists its apps to read,** as its config holds them, with what each is and its folder,
      beside the sync, adding an app, the rules and the prompts. Nothing on it runs.

   **Built (the cut):** the process layer, node-pty, xterm and qrcode are gone, and the packaged app has no native
   module.

   **Decided on 2026-12-17, for the Desktop with a company:**
   4. **"New project" asks what `lore new` asks.** Its first section is the default company, at the commit fetched
      then, with a preset that fills the form and any answer still open to change, and "no company", which follows
      Lore's rules alone. Without a default company the section is not shown, and a company on another Lore's rules
      shows the CLI's error until "no company" is chosen.
   5. **`lore check` shows in the list and on a project's screen.** The list fetches each company once and checks
      every project, in tags: edited by hand, commits behind, exceptions, not listed. The screen shows every finding
      in the CLI's words, and each exception with its reason.

   **Built (company and check):** the company and its presets in "new project", the check in the list and on a
   project's screen, run again on asking. A preset's worker, which the form does not make, is named for `lore add`.

   **Decided on 2026-12-17, for the screens for decisions:**
   6. **One screen for the default company,** read from the clone Lore keeps, fetched on opening: its rules, each marked
      when it replaces one of Lore's, its decisions, the projects it lists and its presets.
   7. **A decision is proposed through a form and a prompt.** The engine writes `.lore/decisions/<date>-<subject>.md`
      (what was decided, the options weighed, why, who and when, the rules it changes) as one commit on
      `lore/decision-<date>-<subject>`, and answers a prompt for the person's assistant to change the rules on the same
      branch. Pushing and the pull request are the person's.
   8. **It is written in the person's own working copy,** chosen once and kept by the company's address: Lore's clone
      is reset to the main branch each time it is fetched, so a branch there would be lost.
   9. **A listed project is matched by its address** to one in the Desktop's list, as `lore check` matches it, and
      shows its check there; the others are not on this machine, and nothing is cloned.

   **Built (decisions):** the Company screen, `engine/src/decide.ts`, and the branch checks `lore sync` and a proposal
   share, in `engine/src/branch.ts`. Item 7 is done.

**Released as 1.5.0 (2026-12-18),** the first version on npm, as `@leonardfreitas/lore`: Lore for a company's
decisions (items 1 to 7), open source in a public repository, `lore learn` removed, and Windows' tests given the time
they take. Its first publish is the owner's, by hand; from 1.5.0 on, the tag publishes. The CI's full run passed all
22 jobs on the release branch.

**Released as 1.5.1 (2026-12-18),** the same as 1.5.0, so that the tag publishes once: npm trusts the workflow only
after a publish through it, due by 2026-12-20, and 1.5.0's tag found its version on npm already and published nothing.

**Released as 1.6.0 (2026-12-18):** a company's own templates (step 5, items 1 to 4), `lore decide` and
`lore company projects`, and Lore Desktop and the installers removed. The tag publishes it to npm.

**Several APIs in a project, decided on 2026-12-23.** It reverses "a second api is not offered" in
`engine/src/apps.ts`: a larger project splits its back end, so a workspace may hold one API or several.
1. **Each API is independent.** Lore does not decide how one API reaches another, nor which client or worker talks to
   which: that is the project's. The first API is the one Lore generates today, sign-in and every example included;
   each one after it is a basic API, without sign-in.
2. **The basic API is the `api` template with sign-in cut,** never a template of its own: sign-in becomes a feature of
   the template, marked as the others are, and with it go what rests on it (email, social, staff, MCP, the tenants and
   the internal routes). One source for the infrastructure, so a fix reaches both, and `.lore/`, the company's `api`
   template and `verify.mjs` keep holding.
3. **It holds the structure alone:** the layers, the shared domain error and transactions, health and readiness,
   MikroORM with Postgres and its migrations, the config, the languages and the tests, and no table. MikroORM 7.2.0
   refuses to start with no entity unless `discovery.warnWhenNoEntities` is false (its `Configuration.js`), so the
   basic API sets it.
4. **Each API keeps its own Postgres:** its own `docker-compose.yml`, its container named after the project and the
   API, and a port of its own.
5. **Nothing is wired to a basic API.** The clients keep talking to the first API, whose client `packages/api-contract`
   stays; a basic API comes with no contract and no address in the clients. `.lore/` says how to wire one.
6. **Workers stay with the first API,** which shares `WORKER_TOKEN` with them as today; a basic API comes with no
   internal routes.

   Following rules already in force, with no decision of their own: an API after the first is asked for as a second
   web app is, `--app <name>=api` and `lore add api <name>`, and in a preset's `apps`; several APIs make a workspace;
   and each API takes the next free port, `PORT` from 3000 and `POSTGRES_PORT` from 5432, as `lore add` gives a second
   web app its own.

   **Order, one pull request at a time:**
   1. **Done:** these decisions.
   2. **Done:** sign-in as a feature of the `api` template, `sign-in` in `engine/src/features.ts`, and
      `withoutSignIn`, which turns it off with everything that rests on it and keeps the languages and the tenancy.
      What it lists, and every line marked `lore:sign-in`, goes: the accounts, the profiles, the sessions, the routes
      that need a person, the internal routes, `@fastify/cookie` and `jose`, the secrets in `.env.example`, and every
      migration. CORS, the rate limits and the documentation stay, as infrastructure. The test of the languages'
      hook now uses routes of its own, so it holds in both. Proved by `verify.mjs` on a basic API alone, of one
      language and of two, and on two full ones; nothing generates a basic API yet, so CI proves it from item 3,
      which also brings `lore company verify` a basic API, since a company's `api` template must mark what rests on
      sign-in too.
   3. **Done:** several APIs in `lore new`, `lore add` and presets: `api` repeats, and `enabledForApp` gives an API
      after the first `withoutSignIn`. Each takes the next `PORT` and `POSTGRES_PORT`, its Compose project is
      `<project>-<api>` (the first keeps the project's name, as before), every API trusts the web apps, and the root's
      `dev` sets each database up. `lore db` works on the API the directory is in, else the first; `lore clean` on
      every one. `ports.mjs` moves only the URLs that named the old port, so moving one API leaves the others' alone.
      `verify.mjs` proves each API on its own port; `lore sync` keeps the first API first; `lore company verify` adds
      a basic API when the company changes the `api` template; and the CI's matrix has `several-apis`, one basic API
      generated and one added.
   4. **Done:** the document of `.lore/` on wiring a basic API, decided on 2026-12-26. Lore still wires nothing; the
      document is the rule a project follows when it does. Only the first API calls a basic API: no client, and no
      worker, which goes through a route under the first API's `/api/internal`. Each basic API has a token of its own,
      `SERVICE_TOKEN`, and answers 404 without it under `/api`; the first API holds `<NAME>_URL` and `<NAME>_TOKEN`.
      A basic API has no person: the first API sends the ids a route needs as data of that route. It lives in a
      feature of its own, `features/apis/api/wiring.md`, which ships only to a workspace of more than one API (and
      arrives with `lore add`), so a company may replace it. That no app reads another's database is a line of
      `base/monorepo/dependencies.md`, which no company replaces.
   5. **Done:** the guard in the template. A basic API is born with `service-token.hook.ts`, which answers 404 under
      `/api` without `SERVICE_TOKEN` (health, and the documentation development serves, stay open), read from the
      route matched, and its tests; a feature of its own, `basic-api`, the opposite of sign-in, whose registration in
      `app.ts` is written commented out and opened, as a project of one language's part is. The worker's routes and
      the guard compare a token through one `bearer.ts`. `lore new` and `lore add` draw each basic API's token into its
      `.env` and write `<NAME>_URL` and `<NAME>_TOKEN` into the first API's, with a sample token in its example; an API
      after the first may not be named `api`, `database` or `worker`, whose keys the first API's `.env` holds, and
      `ports.mjs` moves `<NAME>_URL` with the basic API's port. `wiring.md` names the tests as its enforcement.

**Released as 1.7.0 (2026-12-26):** several APIs in a workspace, items 1 to 5 above. The tag publishes it to npm.

**Sending real email, decided on 2026-12-26.** The owner chose Amazon SES, which revises "Lore never installs a tool
requiring a commercial account" for email alone (`docs/stack.md`): the adapter ships dormant, and a project without an
AWS account runs as before, its mail in the log. The rule stays free to change: a company replaces
`libs/ses/api/mailer.md` and the adapter, and a project's `.context/` wins over both.
1. **The SDK alone,** `@aws-sdk/client-sesv2`'s `SendEmailCommand` in a `SesMailer`, not Nodemailer, which needs the
   same package beneath it.
2. **When it is configured:** `MAIL_FROM` set, in any environment, sends through SES; unset, `LogMailer` writes to
   the log, and production refuses to start on it.
3. **Credentials from the AWS chain,** the role in production; `env.ts` declares `MAIL_FROM`, an address, and
   `AWS_REGION`, required beside it.
4. **Text and html:** the `Mail` gains an `html`, which `htmlOf` builds from the text, so each language's mail is
   written once.
5. **A failed send is logged and swallowed,** after the SDK's own retries, with SES's answer and never the subject or
   the text, which carry the code.
6. **The rule split:** `features/email/api/mailer.md` neutral, `libs/ses/api/mailer.md` how SES fulfils it.
7. **Proved with a client of the test's own,** which checks the command sent; no AWS account in CI.

   **Done:** all of it, in one pull request.

**Released as 1.8.0 (2026-12-26):** real email through Amazon SES. The tag publishes it to npm.

Deploying, which was next, waits.

## Prumo's leftovers

Actions the owner runs, outside this repository.

- **Deprecate the npm package:** `npm deprecate "@stjoseph/prumo@*" "<message>"`, which says Prumo is now private.
  The versions stay installable: the `prumo` clone's `upgrade` still reads them for 0.x projects.
- **Take the site offline:** remove the DNS records of `stjosephworks.org` at GoDaddy (the root A, the `www` and
  `prumo` CNAMEs), then remove the domain from the Vercel account. Both Vercel projects are already deleted.

## Loose ends

- **A converted project's `.env`:** Git does not track it, so the conversion leaves its comment saying `prumo new`.
  Only a comment.

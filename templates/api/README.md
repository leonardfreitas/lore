# api

## Requirements

Node 22.23.4 or later, pnpm 10.26 or later, and Docker Desktop running: the database and the tests both run in it.
On Windows, Docker Desktop needs its WSL2 backend and Linux containers. Keep the project in a Windows folder, or
work entirely inside a WSL distribution; Windows tools on a project inside the WSL filesystem are not supported.

## Running it

```sh
pnpm install
pnpm dev
```

`.env` comes with the generated project, copied from `.env.example`. It is not committed, so on a fresh clone run
`cp .env.example .env`.
<!-- lore:sign-in -->
The generated copy holds a random `JWT_SECRET`; on a fresh clone, replace the example's with 32 or more random
characters.
<!-- lore:end-sign-in -->

`DATABASE_URL` starts as `MISSING`. While it is, `pnpm dev` offers to create the database first: it asks for a name,
starts Postgres from `docker-compose.yml` on port 5432 or the next free one (kept in `POSTGRES_PORT`), writes the URL
into `.env`, and migrates. `pnpm db:setup` does the same at any time. Without a terminal every answer comes from a
flag: `--name`, `--port`, `--skip-migrate`, and `--json` for one JSON result on stdout.

The API listens on the port in `PORT`, `http://localhost:3000` by default. Outside production, its documentation is
at `/api/docs`.

Before it starts, `pnpm dev` checks that the port is free. When something else holds it, it says what does, by
name and pid, and asks whether to stop that process or to move this app to the next free port. Moving it writes the
new port to `.env`, along with every URL that pointed at the old one. Without a terminal, pass `--kill` or
`--change` to `scripts/ports.mjs`, or the command stops rather than choosing for you.

Ctrl+C stops everything `pnpm dev` started, not only what the terminal signals: the script remembers the processes
it spawned, stops them, and frees the port. Anything it did not start is named and left alone.
<!-- lore:sign-in -->

Authentication is the API's own: `/api/auth/refresh`, `sign-out` and `session`, and the routes of each way in. The
web receives httpOnly cookies; a native client sends `X-Auth-Transport: bearer` and receives the tokens in the body.
<!-- lore:password -->

<!-- lore:sign-up -->
A password account signs up at `/api/auth/sign-up` and signs in at `/api/auth/sign-in`.
<!-- lore:end-sign-up -->
<!-- lore:staff -->
The staff open the accounts: nobody signs up, and nobody deletes their own. An account signs in at
`/api/auth/sign-in`. The routes at `/api/v1/users`, for whoever holds the `users:manage` permission, list the
accounts, open one with a temporary password, change its roles, disable it in place of deleting it, and give it a
new temporary password. A temporary password is shown once, and every other route answers
`password_change_required` until the account replaces it at `/api/auth/password`. The roles, and what each one
grants, are in `src/domain/auth/entities/user.entity.ts`.

The first admin comes from a command, which prints their temporary password once:

```sh
pnpm user:create-admin ana@example.com
```

Run it again whenever nobody who manages the accounts can sign in. Where the code is built, as in production, the
same command is `node --env-file-if-exists=.env dist/infra/cli/create-admin.js ana@example.com`.
<!-- lore:end-staff -->
<!-- lore:end-password -->
<!-- lore:email-code -->

Anyone signs in by a 6-digit code: `/api/auth/email/code` sends it, and `/api/auth/email/sign-in` checks it,
creating the account the first time. Until `MAIL_FROM` is set, no mail is sent: `LogMailer` writes each mail to
this API's log, in a line starting `[mail] to`, so read the code there. Set it, with `AWS_REGION`, and Amazon SES
sends; see `.lore/libs/ses/api/mailer.md`.
<!-- lore:end-email-code -->
<!-- lore:phone-code -->

Anyone signs in by a code texted to a mobile number: `/api/auth/phone/code` sends it, and `/api/auth/phone/sign-in`
checks it, creating the account the first time. No text is sent yet: `LogTextMessages` writes each one to this API's
log, in a line starting `[sms] to`, and only numbers in the countries of `SMS_COUNTRIES` are texted. Set both before
going live; see `.lore/features/phone/api/`.
<!-- lore:end-phone-code -->
<!-- lore:email -->

An account must confirm its email before it can sign in. `/api/auth/email/verification` and `/api/auth/email/verify`
send and check the 6-digit code, and `/api/auth/password/forgot` and `/api/auth/password/reset` do the same for a new
password. Until `MAIL_FROM` is set, no mail is sent: `LogMailer` writes each mail to this API's log, in a line
starting `[mail] to`, so read the code there. Set it, with `AWS_REGION`, and Amazon SES sends; see
`.lore/libs/ses/api/mailer.md`.
<!-- lore:end-email -->
<!-- lore:social -->

Sign-in with a provider starts at `/api/auth/social/<provider>` and comes back to its `callback`. Until a provider's
settings are filled in `.env`, it answers `provider_not_configured`; `.env.example` lists them and says where each
one comes from.
<!-- lore:end-social -->
<!-- lore:mcp -->

The MCP server answers at `/api/mcp`. This API is also the OAuth authorization server that issues its tokens: an MCP
client finds it through `/.well-known/oauth-protected-resource`, and the user signs in and consents on the first web
app in `WEB_ORIGIN`.
<!-- lore:end-mcp -->
<!-- lore:end-sign-in -->

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm test` | Runs the suite against a throwaway Postgres; Docker must be running |
| `pnpm lint` | Biome |
| `pnpm typecheck` | `tsc --noEmit`, also run before every push |
| `pnpm db:setup` | Creates a development database in Docker, writes its URL into `.env`, and migrates |
| `pnpm db:migrate` | Runs the migrations |
| `pnpm db:migration:create` | Generates a migration from the entity diff, to be read and edited before committing |

## Branches

Work lands through `dev` → `staging` → `main`, and large work through a `project/` branch first;
`.lore/defaults/core/git.md` has the rule. `.github/workflows/flow.yml` fails a pull request that skips a step. To make
it required and refuse direct pushes on GitHub, push the three branches and create the two rulesets once, with the
[GitHub CLI](https://cli.github.com):

```sh
git push -u origin main
git push origin main:dev main:staging
gh api repos/{owner}/{repo}/rulesets --input .github/rulesets/flow.json
gh api repos/{owner}/{repo}/rulesets --input .github/rulesets/project.json
```

## Conventions

The rules this project follows live in `.lore/`, and `AGENTS.md` points to them. Read those before
changing how something is done.

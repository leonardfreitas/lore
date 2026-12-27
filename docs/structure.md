# The `.lore/` structure

What a generated project receives, and how it is laid out. Settled in step 0.2 on 2026-09-10.

This document describes **where files live and what they are called**. What goes *inside* a document
(frontmatter, sections, `reviewed:`) is step 0.3 and is not decided here.

---

## Shape

```
<project>/
  AGENTS.md          ← the pointer. Written once, then the team's territory
  CLAUDE.md          ← "@AGENTS.md" plus anything Claude-specific
  .context/
    INDEX.md         ← written empty once. The project's own rules, one line per file
    <subject>/…      ← the team's and its assistant's, never the tool's
  .lore/
    INDEX.md         ← generated. One line per file. The tool's territory
    config.json      ← what the project answered, and the Lore version that wrote it
    SHA256SUMS       ← generated. The SHA-256 of each file of `.lore/` but config.json and sync/, which the CI checks
    sync/            ← the last `lore sync`: its report, prompt, code.patch and context.patch
    core/            ← always present: how `.lore/` and `.context/` work; adoption.md only in an adopted project
    base/<area>/                 ← the base's rules on an area, which no company or project replaces
    defaults/<area>/             ← details a company may replace
    features/<feature>/<area>/   ← how a feature Lore generates works, for a project that has it
    libs/<library>/<area>/       ← how a library the project uses fulfils a rule, at the path of that rule
    company/<layer>/…            ← a project of a company's: its rules, each replacing Lore's at the same path
```

**Nothing in `.lore/` is hand-edited,** except `languages` in `config.json`: a language the project adds goes
there too, so that `lore add` gives a new app every language the others speak
(`features/languages/core/languages.md`). A rule the project wants otherwise is written in `.context/`, which wins
(2026-12-17). `SHA256SUMS` lists every file of `.lore/` but `config.json` and `sync/`, so a pull request that edits one fails its CI
(`.github/workflows/lore.yml`) and `lore check` names it; `lore sync` replaces `.lore/` whole, and reports what the
team had changed.

---

## `.lore/` and `.context/`

**`.lore/` is what Lore ships; `.context/` is what the project decides for itself** (2026-10-30). Both
are read through `AGENTS.md`, and where they disagree `.context/` wins, because it was written for this project and
`.lore/` for every project of its kind.

`.lore/` is namespaced because it is the tool's. There is no established *directory* convention to align with,
since `AGENTS.md` uses nesting rather than a folder, and `.cursor/`, `.claude/` and `.github/` are all
vendor-namespaced. A namespaced folder cannot collide with anything, now or with a future standard. `lore new`
writes it, `lore init` writes it into a project built without Lore, and `lore add` brings the areas a new app
needs.

`.context/` is named for what it holds rather than for the tool, because nothing of the tool's goes in it after the
first day: `lore new` writes its empty `INDEX.md`, or `lore init` when the project kept none, and no command
touches it again. Its files take the shape of
every document here, filed in folders by subject. `core/context.md` tells the assistant when to write one: when
the developer states a rule that outlasts the task, without asking; when it only inferred one, once the developer
agrees.

---

## Areas

An area is a type, or what several share: `core/` ships always, `client/` follows either client type, `monorepo/`
the architecture, and `api/`, `database/`, `web/`, `mobile/` and `worker/` their types. Every area is split into
layers (`plan.md`, step 5) and sits at the same path under each: `base/core/testing.md`, `defaults/core/testing.md`,
`libs/vitest/core/testing.md`. Only `core/` keeps a folder of its own, for how `.lore/` and `.context/` work.

The engine copies the base and the defaults of every area the project holds, the folder of each feature it has under
`features/`, and the folder of each library its templates use under `libs/`, and the index lists one subject's files
side by side, the base's first. A library's file repeats the path of the rule it fulfils, in the base, the defaults or
a feature, and ships only beside it: Next's `libs/next/web/languages.md` reaches only a project that speaks several
languages. A web framework, and where a worker runs, are libraries, not areas (2026-12-10), so a company that builds
on another writes its files under `libs/` without the engine knowing it.

| Area | Holds | Ships when |
|---|---|---|
| `core/` | What crosses every type: testing, TypeScript config, Biome and the hooks, file naming, code style, the branch flow, in its layers; under `core/` itself, how `.lore/` and `.context/` work (`context.md`) and, in an adopted project, how it is brought in (`adoption.md`) | **always** |
| `api/` | The domain/infra structure, the HTTP edge, configuration, errors and logs, in its layers; Fastify, Zod, tsyringe, MikroORM, Sentry and SES under `libs/` | type is `api` |
| `database/` | Database rules and performance, in its layers. Separate from `api/`, since it is about the data, not the HTTP edge | type is `api` |
| `client/` | What every client shares, in its layers: the contract with the API, structure, protected screens, configuration, forms and components; each framework's part under `libs/` (Vite, Next, Astro, Expo, TanStack Router and Query, React Hook Form, shadcn, NativeWind) | type is `web` or `mobile` |
| `web/` | Rendering public and signed-in pages; Next's and Astro's part under `libs/` | type is `web` |
| `mobile/` | Storage on a phone; MMKV's and Expo's part under `libs/` | type is `mobile` |
| `worker/` | Only through features: how a job is written and deployed, under `features/workers/`; SAM's, croner's and Docker's part under `libs/` | type is `worker` |
| `monorepo/` | Apps and packages, the contract package, dependencies between them, and the root's tasks; pnpm's, TypeScript's, Biome's and each framework's part under `libs/` | architecture is `monorepo` |

A feature sits at `features/<feature>/<area>/`, whole, with the libraries its code uses named inside:

| Feature | Holds | A project has it when |
|---|---|---|
| `auth` | Sign-in and sessions on the API, and the session in a client | **always** |
| `languages` | The messages every word comes from and how a language is added (`core/`), and what the API, each client, the web and mobile add | the project answered `--multi-language` |
| `workers` | The routes only a worker calls (`api/`), how a job is written, and how a worker is deployed (`worker/`) | type is `worker` |
| `apis` | How the first API reaches a basic API, and that nothing else does | the workspace holds more than one API |
| `tenancy` | Isolation by tenant on the API, and the tenant in a client | the project is multi-tenant |
| `mcp` | The MCP server, its tools and their scopes, and the OAuth that authorizes them | the project has an api and a web and answered yes to MCP |
| `codes` | One-time codes whatever their channel: the table, the limits, the sweep, and answers that say nothing about accounts | the project has an api and sends any code |
| `email` | The `Mailer` port, and the codes sent by email: to verify an email and reset a password, or to sign in | the project has an api and answered yes to email, or signs in by `email-code` |
| `phone` | The `TextMessages` and `PhoneNumbers` ports, `SMS_COUNTRIES`, and sign-in by a texted code | the project has an api and signs in by `phone-code` |
| `social` | Sign-in with a provider: the trip there and back, and how an account is linked | the project has an api, a web or mobile app, and chose a provider |
| `staff` | Accounts the staff open: roles and permissions, the temporary password, disabling, the first admin's command | the project has an api and answered `--accounts staff` |

A document may mark what it says about one feature with `<!-- lore:<feature> -->` and `<!-- lore:end-<feature> -->`:
a project without that feature receives the document without it, as it receives a README.
`features/auth/api/auth.md` holds a paragraph for each way in, `features/email/api/codes.md` one for verification and
one for sign-in by code, and `base/api/authorization.md` the base's rule on tenants, so no project reads about a flow
it does not have.

These two tables are the inclusion rule, and they live in the engine as explicit tables (`areasFor`,
`FEATURE_LAYERS`), not as a manifest per area, and not as convention-plus-exceptions.

**`client/` is the only row that is not a simple equality.** It exists because what `web` and `mobile` share carries
most of the silent-failure rules on the client side, and two copies drifting would mean one of them quietly ceasing to
be true. A Next or Astro app's public pages use the contract, and its signed-in area TanStack Query's rules as well.

**`core/` is the only unconditional area, so it is always-loaded context.** The bar for entering it is *crossing
every type in fact*, not seeming general. If it bloats, every project pays on every session. A project of several
languages speaks them from messages whatever its types (2026-10-29), so their rule sits in
`features/languages/core/`, and what each type adds to it is that area's `languages.md`. A project of one language
(2026-10-30) receives none of them: one paragraph of `defaults/core/conventions.md` says its words are written where
they are shown, in its language.

**One type, one library per framework.** Since 2026-10-27 `web` is one type whatever it is built with, because a
public site is often the whole web app and needs the same sign-in. Its frameworks share the rules of `client/` and
`web/`; routing, rendering, data fetching on the server, build and deploy target differ end to end, so each framework
fulfils them in files of its own under `libs/`. One document covering all three would say *if Next do X, if Vite do Y*
in nearly every rule.

---

## Files inside an area

**One file per subject**, where a subject is settled by a test:

> Would an assistant ever need this without the rest?

If the answer is no, the two subjects are one file. A file only ever read alongside another does not
justify existing.

**Plain names, no numbering.** `modules.md`, not `10-modules.md`. The folder already does the
grouping a number used to do, and reading order is the index's job. Numbers age badly: inserting
between 10 and 20 works until the third file, and renumbering breaks every link, including, once
path-scoped rules exist, every glob that names a file.

---

## The index

`.lore/INDEX.md` is generated at scaffold time and lists one line per file across the areas the
project actually received. `.context/INDEX.md` lists the project's own rules in the same form, kept by whoever writes
one. `AGENTS.md` points at both, a line each.

**The split is about ownership, not size.** `AGENTS.md` is where the team writes *our deploy works
like this* and *do not touch X*. If `lore add` had to rewrite it to update a list, it would be
rewriting a file with human edits in it, and a tool that rewrites a hand-edited file loses content
sooner or later. `INDEX.md` is the tool's territory; regenerating it is safe.

---

## What this does not decide

| Question | Owner |
|---|---|
| What a document contains: frontmatter, sections, `reviewed:`, `applies-to:` | step 0.3 |

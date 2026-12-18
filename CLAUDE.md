# Lore: Project Brief

> Read this file completely before doing anything.
> This repository is under active construction. Nothing here is finished.

---

## 0. Naming

The project is called **Lore**.

| Context | Form |
|---|---|
| Prose, documentation, titles | `Lore` |
| CLI command, package name, paths | `lore` (lowercase) |
| The npm package of the CLI | `@leonardfreitas/lore` |
| The folder written into a generated project | `.lore/` |

Never `LORE` or `LoreJS`.

---

## 1. What this repository is

**Lore is not an application.** It is a context and scaffolding system for starting new TypeScript
projects, and the place where what its owner learns while building them accumulates. It is open source, under the MIT
license, for any company to use. Its decisions stay its owner's: issues and pull requests are welcome, and the owner
decides and merges ([`CONTRIBUTING.md`](CONTRIBUTING.md)).

| Part | Purpose |
|---|---|
| The knowledge base | Markdown describing every convention a generated project must follow |
| `templates/` | Runnable skeletons: code, not documentation |
| `engine/` | What Lore does: generates, adopts, syncs and grows projects, and copies the right context in |
| `cli/` | The `lore` command over the engine: what an AI assistant runs in a terminal |
| `desktop/` | Lore Desktop, in Electron, over the same engine: what the owner works in |

A generated project receives a `.lore/` folder. From then on, any AI assistant working in that
project reads it and knows the rules without being told them.

**Core idea:** the conventions live in the project, not in someone's head.

---

## 2. Language rules, non-negotiable

| What | Language |
|---|---|
| Every file written into this repository | **English** |
| Every identifier, comment, commit message | **English** |
| Conversation with the user in chat | **Portuguese (pt-BR)** |

The user thinks in Portuguese. The artefact is always English. Never mix the two inside a file.

---

## 3. The prime directive: ASK BEFORE YOU WRITE

**This is the most important rule in this file.**

The user is the architect. You are the drafter. Every decision that ends up in a document must be
explicitly approved by the user first.

### Never

- Write a decision the user has not confirmed
- Assume a convention because it is "standard" or "best practice"
- Fill a gap silently because it seemed obvious
- Produce a finished document and ask for review afterwards
- Batch many decisions into one question

### Always

- Surface every decision point as it appears, **one at a time**
- Present the real options, with the actual trade-off of each
- Give your recommendation and say *why*. You are expected to have an opinion
- Wait for the answer before writing
- Say so explicitly when you are uncertain, or when the ecosystem has likely moved since your
  training data

### Question format

```
DECISION: <short name of the decision>

Context: <why this decision exists, in 1–2 sentences>

Options:
  A) <option>: <consequence>
  B) <option>: <consequence>

My recommendation: <letter>, <one-line reasoning>

What is your call?
```

Ask in Portuguese. Write the resulting document in English.

### Verify, do not recall

A claim about a library, a version or an API is **checked before it is used**. The npm registry and
the project's own documentation are sources. A search snippet is not, because it may quote something
undated. This rule is here because ignoring it has already produced wrong recommendations in this
repository, including in the session that wrote this line.

### Ideas and gaps

Noticed something missing? Raise it as a question, never as a finished section.

```
SUGGESTION: <what you noticed>
Why it matters: <impact if we skip it>
Open a decision now, or leave it for later?
```

---

## 4. How a documentation session runs

One document at a time. Never start a second before the current one is approved.

1. **Announce the scope.** "Now we document X. It covers A, B, C. Anything to add or remove?"
2. **List the decision points** the document contains: just the list, no answers yet.
3. **Ask them one by one**, waiting for each answer.
4. **Write the file in English.**
5. **Show the result and stop.** Do not chain into the next file.

If an answer is ambiguous, ask again. A wrong assumption becomes a permanent rule in every future
project.

---

## 5. What Lore produces

Two answers decide everything:

| Answer | Values |
|---|---|
| **Type**, what the artefact is | `api` (Fastify) · `web` (Vite, Next or Astro, with React) · `mobile` (Expo) · `worker` (AWS Lambda or a host of your own, beside an api) |
| **Architecture**, how they are laid out | `alone` · `monorepo` |

`alone` produces one project of one type. `monorepo` produces a workspace holding the types chosen.

*How* the CLI asks this, and every other question it asks, lives in `cli/`, not in this file.

---

## 6. Decisions already locked

The stack is settled and lives in **[`docs/stack.md`](docs/stack.md)**: structural rules, installed
packages, version floors, and the nineteen entries deliberately dropped.

Treat it as given. If you believe an entry is wrong, say so once, clearly, then follow it.

The three that govern everything else:

- **PostgreSQL 18+**, UTC, `timestamptz`, UUID v7 generated by the database.
- **Fastify with a structure of our own**: ports and adapters, a domain that imports neither the ORM
  nor the HTTP framework, exceptions and no `Result`.
- **Version floors** accumulate: Postgres 18, Node 22.23.4, pnpm 10.26, TypeScript 6.0.

---

## 7. The assistant layer

A generated project is not tied to one assistant. `.lore/` is the single source of truth for what
Lore ships, and `.context/` for what the project decides itself, which wins where they disagree. Both stay
neutral; the scaffolder writes the entry file each tool loads, and nothing more.

| File | Read by |
|---|---|
| `AGENTS.md` | The real pointer into `.context/` and `.lore/`. Codex, Cursor, Copilot (in VS Code by default), Gemini CLI, Windsurf, Zed and 20+ others |
| `CLAUDE.md` | Claude Code only: an `@AGENTS.md` import plus anything Claude-specific |

No generated skills, subagents or slash commands. Those change every quarter.

---

## 8. Repository layout

```
CLAUDE.md          ← this file. The filename is what makes Claude Code load it
README.md          ← the front page
docs/              ← Lore's own documents: what is in force. Index in docs/README.md
.lore-templates/  ← the knowledge base. Copied into a project's .lore/
templates/         ← runnable skeletons, one per type
engine/            ← the engine: what `lore new`, `init`, `sync`, `check`, `add`, `db` and `clean` do
cli/               ← the `lore` command over the engine, which the AI runs in a terminal
desktop/           ← Lore Desktop, in Electron, over the same engine; its own AGENTS.md says how it is built
```

How a template is changed and how a change is proved is in
[`docs/maintaining-templates.md`](docs/maintaining-templates.md). This file does not describe it.

---

## 9. Where things are decided

**This file points; it does not describe what another step owns.** Two sources of one truth always
diverge, and it is the summary that goes stale. The previous era of this repository failed exactly
that way.

| Question | Lives in |
|---|---|
| What is locked | [`docs/stack.md`](docs/stack.md) |
| How the `.lore/` knowledge base is maintained | [`docs/maintaining-templates.md`](docs/maintaining-templates.md) |
| The `.lore/` structure | [`docs/structure.md`](docs/structure.md) |
| The document template | [`docs/document-template.md`](docs/document-template.md) |

---

## 10. Anti-patterns

| Anti-pattern | Why it kills |
|---|---|
| Writing a document without asking | The user loses ownership of their own architecture |
| Long code blocks inside `.md` | Nothing verifies them. They rot, and the assistant obeys them anyway |
| Context files that contradict each other | The assistant picks one at random |
| Shipping conditional context unconditionally | Wrong platform advice is worse than none |
| Deciding something "because it's standard" | Standards change. The user's reasoning is the asset |
| Asserting a version or an API from memory | It has already been wrong here more than once |

---

## 11. Housekeeping

- **Commits** are English, imperative mood, one decision per commit where possible.
- **Branches**: `main`, and short branches off it, `task/`, `fix/`, `chore/`, `docs/` or `refactor/`, each merged by
  pull request, which the owner merges. Nobody pushes to `main`: its ruleset takes a change only through a pull request
  whose CI passed. There is no `dev` or `staging`: Lore deploys nothing.
- **A release** is the version in the root `package.json`, the one version of the CLI and the Desktop, merged to
  `main` and tagged `v<version>` there. Every pull request runs the CI's full run, the template matrix and Windows
  included, so the release's own pull request is its proof. The tag publishes the CLI to npm through `publish.yml`, which
  npm trusts with no token.
- **This repository starts at one commit,** made public on 2026-12-18. Its history before it, with pull requests #1
  to #51 and the tags `v1.0.0` to `v1.4.0`, lives in `leonardfreitas/lore-archive`, private and archived.
- **Lore was called Prumo.** Its history lives in `leonardfreitas/prumo` and, before it, in `stjosephworks/prumo`,
  `prumo-desktop` and `prumo-site`, archived. Read them to understand why something is the way it is, never to learn
  what is in force.

---

## 12. Start here

1. Read `docs/README.md`, then `docs/stack.md` and `docs/structure.md`
2. Report what the repository holds today
3. Propose the next piece of work and its scope
4. Wait for approval before asking the first decision question

Do not begin writing anything until the user confirms the scope.

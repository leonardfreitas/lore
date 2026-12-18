# Bringing the project in

## Rule

This project was built before Lore and adopted with `lore init`, so `.lore/` describes where it is going, not
where it is. It gets there one request at a time:

- **New code follows `.lore/` in full.** A module, route, screen or entity written now is written as the
  conventions say, even beside older code written otherwise.
- **Code a request already touches is brought to the conventions in the same change.** That means the files the task
  edits, and not their neighbours. Say in your reply what you adjusted beyond what was asked, so the developer can
  review it apart.
- **A move larger than the task is proposed, never made unasked.** Another framework, ORM, test runner or folder
  layout, or a rename across the codebase: name it and say what it would take, then do the task in the code as it
  stands.
- **What the developer keeps on purpose becomes a rule.** When they say a difference from `.lore/` stays, write it
  to `.context/` as [`context.md`](context.md) says. From then on it wins, and it is no longer adjusted.
- **Adjust only what you can verify.** The project's own checks (types, lint, tests) pass after the change as they
  did before it. Where the project has no check for what you changed, say so.

Where each app lives is in `.lore/config.json`, under `apps`, as `path`. A path written in `.lore/` for a project
Lore generates, such as `apps/api/`, means the app of that type here.

`lore add`, `lore db` and `lore clean` work on code `lore new` generates, and refuse this project. Do the
equivalent by hand, following `.lore/`.

## Rationale

A project that already runs cannot stop to be rewritten, and a rewrite nobody asked for is a change nobody can
review. Bringing in only what a request touches keeps every change the size of its task. The project converges where
it is worked on, which is where conventions matter most.

New code costs nothing extra to write well, so it never adds to what is left to bring in.

A larger move changes what the team builds on, and that is the team's call. Proposed, it can be weighed and planned.
Made in passing, it hides inside an unrelated change.

## Applies to

Every change an assistant makes in this project, for as long as `.lore/config.json` says `"adopted": true`.

## Examples

```
Developer: "Add a field to the invoice form."
✅  The field, plus its validation moved to the schema libs/zod/client/forms.md describes, and the reply says so
❌  The field, and every other form in the app rewritten the same way
```

```
The API is built with Express, and .lore/libs/fastify/ describes Fastify.
✅  "This route follows the base and the defaults; libs/fastify/ waits for Fastify, which would mean <what>. A plan?"
❌  Swapping Express for Fastify while adding a route
```

```
Developer: "We keep Jest here, not Vitest."
✅  .context/testing.md says so, replacing .lore/libs/vitest/core/testing.md, and Jest is no longer adjusted
❌  Proposing Vitest again on the next change
```

## Enforcement

**Review only.** That each change kept to its task, said what it adjusted beyond it, and proposed rather than made
anything larger.

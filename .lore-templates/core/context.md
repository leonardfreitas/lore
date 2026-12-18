# Project rules

## Rule

Keep the rules that are this project's own in `.context/`, at its root: one file per subject, each rule in the
shape every document of `.lore/` has, a title and then **Rule**, **Rationale**, **Applies to**, **Examples** and
**Enforcement**. Group the files in folders by subject, named as the project names things
(`.context/billing/invoices.md`). List every file in `.context/INDEX.md`, as
`- [billing/invoices.md](billing/invoices.md): Invoices`, in the same change that writes it.

**Where `.context/` and `.lore/` disagree, `.context/` wins.** A rule that replaces one of `.lore/` says so in its
Rationale, on a line of its own per file it replaces: `Replaces .lore/<path>: <why>`. It never replaces a file of
`.lore/base/`. The files of `.lore/` themselves are never edited: a change to one is a rule here.

Write a rule there, without asking, when the developer states one that outlasts the task at hand:

- they say *always*, *never*, *from now on*, or the like;
- they decide how this project does something: a library, a name, a flow, a limit;
- they correct something you would need to know next time.

Say in your reply that you wrote it, naming the file, so they can correct it. A rule you only inferred, from the code
or a pattern you noticed, is a proposal: write it once the developer agrees.

Before writing, find the file that already covers the subject, and change it rather than adding a second one.
Do not write what only the task at hand needs, what the code already says plainly, or what `.lore/` already says.

Keep the project's working documents in `.context/` too, when it needs them: a plan in stages with the status of
each, test data, a checklist. They do not take a rule's shape. List them in a section of their own in
`.context/INDEX.md`, after the rules, so that nobody reads one as a rule. Write an open product question down as a
question, and leave it open: never answer it with a sample value from a mockup.

## Rationale

`.lore/` holds what Lore knows about every project of its kind. What this project decides for itself, its domain,
its exceptions, its team's choices, is known only to whoever was in the conversation, and it is lost when the
conversation ends. Written where every assistant reads it, it holds in the next session and for the next person.

A plan or a list of test data is not a rule, and read as one it gives orders nobody gave. A sample value in a mockup
is a placeholder someone drew; taken as the answer, it becomes the product's rule without anyone deciding it.

It wins because it is the more specific: a rule of `.lore/` was written without this project in view, and a rule of
`.context/` for it.

What the developer said is written without asking again, because asking again is the burden this saves. What an
assistant only deduced is not: a wrong guess, once written, becomes the project's rule.

## Applies to

Every file in `.context/`, and every conversation in which the developer says how this project works.

## Examples

```
Developer: "Invoices are always issued in the customer's currency, never converted."
✅  .context/billing/invoices.md, listed in .context/INDEX.md, and the reply names it
❌  Following it in this change only, and losing it when the conversation ends
```

```
✅  .context/api/errors.md, Rationale: "Replaces .lore/defaults/api/errors.md: our clients read `code`, not `detail`."
❌  A second file on errors beside the first, saying something else
```

```
✅  .context/api/errors.md, with its "Replaces .lore/defaults/api/errors.md: …" line
❌  Editing .lore/defaults/api/errors.md itself, which the CI refuses and the next `lore sync` undoes
```

```
✅  .context/plan.md, under "Working documents" in .context/INDEX.md
❌  .context/plan.md listed among the rules
```

```
The mockup shows a 30-day retention, and nobody has decided one.
✅  "Retention: open question. The mockup's 30 days is a sample."
❌  A rule that keeps data for 30 days
```

```
You notice every use case here logs its input.
✅  "Every use case logs its input. Should I write that down as a rule in .context/?"
❌  Writing it down unasked
```

## Enforcement

**CI**, against `.lore/SHA256SUMS`: a file of `.lore/` edited, added or removed by hand fails the pull request.
**`lore check`** says the same, lists every `Replaces` line, and warns of one that replaces the base, names a file
`.lore/` no longer holds, or gives no reason. **Review**: that a rule went into `.context/` when the developer stated
it, into the file that already covered its subject, and into the index.

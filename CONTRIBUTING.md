# Contributing

Issues and pull requests are welcome. Lore is opinionated: it holds one way of building TypeScript projects, decided
by its owner, with the reasons written beside each choice. Whether a change goes in is the owner's call, and the owner
merges.

## An issue

Say what you expected and what happened, with the command, the Lore version (`lore --version`) and the system. For a
change to a convention, say what it costs today and what the change would cost: the reasons are what gets weighed.

## A pull request

1. Open an issue first for anything beyond a fix, so the decision comes before the work.
2. Branch off `main`, as `fix/`, `task/`, `docs/`, `chore/` or `refactor/`.
3. Read [`CLAUDE.md`](CLAUDE.md): every file is in English, and a decision is written only once it is approved.
4. Prove it: `pnpm lint`, `pnpm typecheck` and `pnpm test` at the root, and what
   [`docs/maintaining-templates.md`](docs/maintaining-templates.md) asks of a change to a template.
5. One decision per commit where possible, in the imperative mood.
6. The CI runs on the pull request: the checks on Linux and Windows, the npm package installed and run on both, and
   whole projects generated and verified. `main` takes the change only once its `ci` check passed.

By contributing, you agree that your contribution is licensed under the [MIT license](LICENSE).

# Lore Desktop

Lore's desktop application. It creates Lore projects, from a company's rules or Lore's alone, installs Lore into one
that exists, syncs them, lists them, checks them with `lore check`, and reads their `.lore/` conventions. It runs none
of their apps: a project runs in its own terminal.

It is a face of Lore's engine, never a second implementation of it: the engine of this same repository is bundled
into the app, and everything it knows about a project comes from what the engine exposes and from the files a project
carries.

## Status

**It runs on macOS, Linux and Windows, unsigned**, and shares Lore's version. It creates and lists projects, with
apps named on purpose when asked and each web app on Vite, Next or Astro, in one language or several, installs Lore
into a project that exists, syncs a project to the Lore it runs, adds an app to a workspace, and reads their
`.lore/`. A new project follows the company `lore company use` set, at the commit fetched when the form opens, and a
preset of that company's fills the form. The list checks every project, fetching each company once, and a project's
screen shows what `lore check` found there and the exceptions its `.context/` declares. The Company screen reads the
default company's rules, decisions, listed projects and presets, and proposes a decision: its file, committed on a
branch of the person's own working copy of the company's repository, and a prompt for their assistant to change the
rules there. Every technology choice must work on all three systems.

## Languages

English, Portuguese (Brazil) and Spanish (Latin America). The Desktop opens in the first of the system's preferred
languages it speaks, whatever the region (`es-MX` is Spanish, `pt-PT` Portuguese), and in English when it speaks
none. A language picked in the sidebar is kept in the app's `settings.json` from then on, and switches the window,
the app menu and dialogs at once, without a restart. Its first option, Follow the system,
removes that choice, and the system's language answers again.

A new language is one entry in `src/shared/locales.ts` and one dictionary in each of `src/renderer/i18n/` and
`src/main/i18n/`. The build refuses it until both dictionaries exist, and `src/shared/dictionaries.spec.ts` holds it
to English's shape with no change. The release notes stay in English.

## Working on it

From the repository's root, `pnpm install` installs every package; `desktop/AGENTS.md` lists the commands. The app is
built on the machine that will run it, with `pnpm make` in `desktop/`, or `pnpm --filter desktop make` from the root:
nothing is published, and a build never updates itself. A newer one is built from a newer clone.

## Requirements (for users)

Node 22.23.4 or later and pnpm 10.26 or later, the floors of the Lore CLI it runs. The Desktop checks them through
`lore doctor`; it never installs them.

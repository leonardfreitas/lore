export type CommandHelp = {
  name: string
  usage: string
  summary: string
  options: { flag: string; description: string }[]
}

const JSON_OPTION = {
  flag: '--json',
  description: 'Print one JSON document on stdout and never prompt',
}

const NEW_OPTIONS: CommandHelp['options'] = [
  {
    flag: '--types <list>',
    description:
      'Comma-separated: api, web, mobile, worker; web:next or web:astro chooses the web framework, Vite by default; worker:lambda or worker:vps, Lambda by default, needs api',
  },
  {
    flag: '--app <name>=<type>',
    description:
      'Advanced, repeatable: an app with a name of its own, as backoffice=web or blog=web:next; only web may repeat',
  },
  {
    flag: '--alone',
    description: 'One project of one type; without a terminal, one type needs this or --monorepo',
  },
  { flag: '--monorepo', description: 'A workspace, even for a single type' },
  {
    flag: '--multi-tenant',
    description: 'Ship the multi-tenancy conventions; the code itself is not tenant-aware',
  },
  { flag: '--single-tenant', description: 'No multi-tenancy conventions' },
  {
    flag: '--single-language',
    description: 'One language, its words written where they are shown; --languages names it',
  },
  {
    flag: '--multi-language',
    description:
      'Words in messages, one file per language, so another is a file and its translation',
  },
  {
    flag: '--languages <list>',
    description:
      'en, pt-BR or es-419: one, or with --multi-language comma-separated, the base first',
  },
  { flag: '--mcp', description: 'An MCP server on the api, authorized through the web' },
  { flag: '--no-mcp', description: 'No MCP server' },
  {
    flag: '--sign-in <list>',
    description: 'With an api, comma-separated, one or more: password, email-code, phone-code',
  },
  {
    flag: '--email',
    description: 'Email verification and password reset, by a code sent through the Mailer port',
  },
  { flag: '--no-email', description: 'Neither' },
  { flag: '--social <list>', description: 'Comma-separated: google, apple' },
  { flag: '--no-social', description: 'No social sign-in' },
  {
    flag: '--accounts <who>',
    description:
      'With an api: self, each person opens their own account (the default), or staff, an admin opens each one; staff signs in by password alone',
  },
  { flag: '--skip-install', description: 'Do not run pnpm install' },
]

export const COMMANDS: CommandHelp[] = [
  {
    name: 'new',
    usage: 'lore new [name | .] [options]',
    summary:
      'Generate a project and the .lore/ context it follows; `.` generates into this empty directory, and a project that exists takes `lore init`',
    options: [
      ...NEW_OPTIONS,
      {
        flag: '--company <address>',
        description:
          "Follow a company's rules, by its repository's Git address; without it, the default company `lore company use` set",
      },
      {
        flag: '--no-company',
        description: "Follow Lore's rules alone, even with a default company",
      },
      {
        flag: '--preset <name>',
        description: "Start from one of the company's presets; a flag given beside it wins",
      },
      {
        flag: '--company-revision <commit>',
        description:
          'Draw from this commit of the company --company names, in place of its latest; what `lore sync` asks of an older version',
      },
      JSON_OPTION,
    ],
  },
  {
    name: 'init',
    usage: 'lore init [options]',
    summary:
      'Give an existing project the .lore/ context, from its root; no code changes, and its assistant brings the project in a request at a time. A Prumo 1.0.0 project is converted to Lore instead',
    options: [
      {
        flag: '--types <list>',
        description:
          'What the project holds, as `lore new` takes it; without it, what its package.json files say',
      },
      ...NEW_OPTIONS.filter(
        (option) => !['--types <list>', '--skip-install'].includes(option.flag),
      ),
      { flag: '--detect', description: 'Only print what was found in the project; write nothing' },
      { flag: '--force', description: 'Convert a Prumo project with uncommitted changes' },
      {
        flag: '--prompt',
        description: 'Only print the prompt that starts an assistant on the project; write nothing',
      },
      JSON_OPTION,
    ],
  },
  {
    name: 'sync',
    usage: 'lore sync [options]',
    summary:
      "Bring what is new, on a branch of its own with a commit: in a project, its company's latest rules and this CLI's version, with what changed in its code in .lore/sync/ and the prompt that has its assistant apply it; in a company's repository, Lore's rules at this CLI's version",
    options: [
      {
        flag: '--prompt',
        description: 'Only print the prompt of the last sync; change nothing',
      },
      JSON_OPTION,
    ],
  },
  {
    name: 'check',
    usage: 'lore check [options]',
    summary:
      "Say what in this project is not as Lore wrote it: a file of .lore/ edited by hand, which fails, and, as warnings, an exception of .context/ with no reason or to the base, its company's rules ahead of it, and its absence from the company's list. In a company's repository, a file of .lore/lore/ edited by hand",
    options: [JSON_OPTION],
  },
  {
    name: 'add',
    usage: 'lore add <type> [name] [options]',
    summary:
      'Add an app to this workspace, named after its type unless a name is given; web:next chooses the framework, worker:lambda or worker:vps adds a worker beside the API, and api beside another adds a basic API, with its own database and without sign-in. Only the Lore version that generated the project adds to it',
    options: [{ flag: '--skip-install', description: 'Do not run pnpm install' }, JSON_OPTION],
  },
  {
    name: 'company',
    usage:
      'lore company init <folder> --name <company> | lore company use <address> | lore company projects | lore company verify',
    summary:
      "init writes a company's repository of rules into an empty folder, with Lore's at this version, and runs git init; use clones a company's repository with your own git, or brings the clone up to date, and makes it the default; projects, in a company's repository, clones each project it lists with your own git and checks it: behind, unlisted, edited by hand, and the exceptions several projects make; verify, in a company's repository, generates each preset, or without presets each template it changes, and a basic API when it changes the api template, from the working copy with every feature, and verifies it as Lore's CI does: lint, typecheck, test, build, the API against Postgres in Docker",
    options: [
      { flag: '--name <company>', description: "With init: the company's name" },
      JSON_OPTION,
    ],
  },
  {
    name: 'decide',
    usage: 'lore decide [options]',
    summary:
      "In a working copy of a company's repository, propose a decision: its file in .lore/decisions/, as one commit on a branch of its own, and the prompt that has an assistant change the company's rules and templates to match. Pushing and the pull request are yours",
    options: [
      {
        flag: '--title <text>',
        description: 'What the decision is about; it names the file and the branch',
      },
      { flag: '--decided <text>', description: 'What holds from now on' },
      { flag: '--options <text>', description: 'The options weighed' },
      { flag: '--why <text>', description: 'Why this one' },
      {
        flag: '--rules <list>',
        description:
          'Comma-separated paths under .lore/company/ it changes, as defaults/api/pagination.md; none, and the assistant names them',
      },
      JSON_OPTION,
    ],
  },
  {
    name: 'db',
    usage: 'lore db [options]',
    summary:
      "Create the development database in Docker and write its URL into the API's .env: the API this directory is in, else the first",
    options: [
      { flag: '--name <name>', description: 'Database name; asked when omitted' },
      {
        flag: '--port <port>',
        description: 'Host port for Postgres; the first free from 5432 by default',
      },
      { flag: '--skip-migrate', description: 'Do not run pnpm db:migrate afterwards' },
      JSON_OPTION,
    ],
  },
  {
    name: 'clean',
    usage: 'lore clean [options]',
    summary: 'Remove what a project needed only once, such as the database setup',
    options: [
      { flag: '--dry-run', description: 'List what would be removed, and change nothing' },
      { flag: '--yes', description: 'Do not ask for confirmation; required without a terminal' },
      { flag: '--force', description: 'Clean even while DATABASE_URL is still MISSING' },
      JSON_OPTION,
    ],
  },
  {
    name: 'doctor',
    usage: 'lore doctor',
    summary: 'Check that this machine has what a Lore project needs',
    options: [JSON_OPTION],
  },
  {
    name: 'self-update',
    usage: 'lore self-update',
    summary:
      'Bring Lore to the latest release, through npm; a Lore that runs from a clone of its repository is updated with git there',
    options: [],
  },
  {
    name: 'version',
    usage: 'lore version',
    summary: 'Print the CLI version',
    options: [JSON_OPTION],
  },
  {
    name: 'help',
    usage: 'lore help [command]',
    summary: 'List the commands, or describe one',
    options: [JSON_OPTION],
  },
]

export function findCommand(name: string): CommandHelp | undefined {
  return COMMANDS.find((command) => command.name === name)
}

function columns(rows: [string, string][]): string {
  const width = Math.max(...rows.map(([left]) => left.length))

  return rows.map(([left, right]) => `  ${left.padEnd(width)}  ${right}`).join('\n')
}

export function helpText(command?: CommandHelp): string {
  if (command !== undefined) {
    return `Usage: ${command.usage}\n\n${command.summary}\n\nOptions:\n${columns(
      command.options.map((option) => [option.flag, option.description]),
    )}`
  }

  return `Usage: lore <command> [options]\n\nCommands:\n${columns(
    COMMANDS.map((entry) => [entry.name, entry.summary]),
  )}\n\nOptions:\n${columns([
    ['-h, --help', 'Show help; `lore <command> --help` for one command'],
    ['-v, --version', 'Print the CLI version'],
    [JSON_OPTION.flag, JSON_OPTION.description],
  ])}`
}

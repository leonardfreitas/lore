import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { appDirectory, appsOf, appsOfType } from './apps.ts'
import type { Answers } from './context.ts'
import type { SignInMethod, SocialProvider } from './features.ts'
import type { Language } from './languages.ts'
import { CliError } from './output.ts'

const SCRIPT = join('scripts', 'database.mjs')

export function findProjectRoot(from: string): string {
  let directory = resolve(from)

  while (!existsSync(join(directory, '.lore', 'config.json'))) {
    if (dirname(directory) === directory) {
      throw new CliError(
        'not_a_project',
        'Not inside a Lore project: no .lore/config.json here or above.',
      )
    }
    directory = dirname(directory)
  }

  return directory
}

// What `.lore/config.json` holds: the answers, and from 0.1.1 the version that wrote them.
export type Config = Omit<Answers, 'name'> & { lore?: string }

export function readConfig(root: string): Config {
  const config = JSON.parse(readFileSync(join(root, '.lore', 'config.json'), 'utf8')) as Omit<
    Config,
    'signIn' | 'languages' | 'multiLanguage' | 'mcp' | 'email' | 'social'
  > & {
    signIn?: SignInMethod[]
    languages?: Language[]
    multiLanguage?: boolean
    mcp?: boolean
    email?: boolean
    social?: SocialProvider[]
  }

  // `mcp` is written from 0.1.0, `email` and `social` from 0.4.0; a project before them had none of the three.
  // Written from 0.9.0; a project before it signed in with a password, and only that.
  // Languages from 0.10.0; a project before it spoke one, English, its words written in each component.
  return {
    ...config,
    mcp: config.mcp ?? false,
    email: config.email ?? false,
    social: config.social ?? [],
    signIn: config.signIn ?? ['password'],
    multiLanguage: config.multiLanguage ?? false,
    languages: config.languages ?? ['en'],
  }
}

// `lore add`, `db` and `clean` work on the code `lore new` generates, which a project `lore init` adopted does not
// hold: each refuses it, saying what it would have needed.
export function refuseAdopted(config: Config, command: string, needs: string): void {
  if (config.adopted === true) {
    throw new CliError(
      'adopted_project',
      `This project was adopted with \`lore init\`, and \`lore ${command}\` needs ${needs}, which only a project \`lore new\` generated holds.`,
    )
  }
}

// Where each API sits, the first first; none when the project has no API.
export function apiPaths(root: string): string[] {
  const config = readConfig(root)

  return appsOfType(appsOf(config), 'api').map((api) =>
    appDirectory(root, config.architecture, api),
  )
}

// The API a command works on: the one the directory is inside, else the first; undefined when the project has none.
export function apiPath(root: string, cwd = root): string | undefined {
  const apis = apiPaths(root)
  const here = resolve(cwd)

  return apis.find((api) => here === api || here.startsWith(`${api}${sep}`)) ?? apis[0]
}

export function apiDirectory(root: string, cwd = root): string {
  const api = apiPath(root, cwd)

  if (api === undefined) {
    throw new CliError('no_api', 'This project has no api, so it has no database to create.')
  }

  if (!existsSync(join(api, SCRIPT))) {
    throw new CliError(
      'script_missing',
      `${join(api, SCRIPT)} does not exist; the project predates \`lore db\` or was cleaned.`,
    )
  }

  return api
}

// The project's own database script, once the project is known to have one: the logic lives in the project, so it
// runs without Lore installed, and `lore db` only finds it. The script answers --json itself.
export function databaseScript(cwd: string): { api: string; script: string } {
  const root = findProjectRoot(cwd)

  refuseAdopted(readConfig(root), 'db', "the database script Lore's api ships")

  const api = apiDirectory(root, cwd)

  return { api, script: join(api, SCRIPT) }
}

// The script run in this terminal, its stdout passed through untouched. `node` from the PATH, as the project's own
// scripts are run: the engine's own process may not be Node.
export async function runDatabase(args: string[], cwd: string): Promise<number> {
  const { api } = databaseScript(cwd)
  const child = spawn('node', [SCRIPT, ...args], { cwd: api, stdio: 'inherit' })
  const status = await new Promise<number | null>((done, fail) => {
    child.on('error', fail)
    child.on('close', done)
  })

  return status ?? 1
}

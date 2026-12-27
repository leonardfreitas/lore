import { existsSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import {
  API_URL_KEYS,
  type App,
  appsOf,
  appsOfType,
  DATABASE_PORT,
  PORTS,
  templateOf,
  typesOf,
  validateApps,
  type WebFramework,
  type WorkerKind,
} from './apps.ts'
import type { ChildOutput } from './command.ts'
import { companyAt } from './company.ts'
import {
  type AppType,
  adaptAppConfig,
  CLIENTS,
  collectCatalog,
  copyApp,
  copyTemplate,
  extractContract,
  extractI18n,
  joinContract,
  joinI18n,
  rootDevPrefix,
  type Templates,
  takeBuildApprovals,
  templatesOf,
} from './compose.ts'
import { type Answers, areasFor, growContext, type Knowledge, partsOf } from './context.ts'
import { findProjectRoot, readConfig, refuseAdopted } from './database.ts'
import { applyFeatures, enabledFor, enabledForApp } from './features.ts'
import {
  composeName,
  nameCompose,
  nameMobileApp,
  run,
  settleMobileScheme,
  shareWorkerToken,
  watchInterrupt,
  wireBasicApi,
  writeLocalEnv,
} from './generate.ts'
import { readJsonc, setJsonc } from './jsonc.ts'
import { applyLanguages } from './languages.ts'
import { schemeFor } from './names.ts'
import { CliError } from './output.ts'
import { cliVersion, mismatch } from './version.ts'
import { addApprovals, addToCatalogs } from './workspace-yaml.ts'

// What the run changed, so a failure halfway puts the project back as it found it: each file it rewrote returns
// to what it held, and each it created goes.
class Journal {
  private readonly before = new Map<string, string | null>()

  async keep(path: string): Promise<void> {
    if (!this.before.has(path)) {
      this.before.set(path, existsSync(path) ? await readFile(path, 'utf8') : null)
    }
  }

  creates(path: string): void {
    if (!this.before.has(path)) {
      this.before.set(path, null)
    }
  }

  async undo(): Promise<void> {
    for (const [path, text] of [...this.before].reverse()) {
      if (text === null) {
        await rm(path, { recursive: true, force: true })
      } else {
        await writeFile(path, text)
      }
    }
  }
}

function envLine(text: string, key: string): string | undefined {
  return new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1]?.trim()
}

function withEnvLine(text: string, key: string, value: string): string {
  return text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`)
}

async function readEnv(directory: string): Promise<string> {
  for (const file of ['.env', '.env.example']) {
    const text = await readFile(join(directory, file), 'utf8').catch(() => undefined)

    if (text !== undefined) {
      return text
    }
  }

  return ''
}

const SCHEME_BLOCK = (scheme: string) =>
  `# The mobile app's scheme, as in app.json: where it is sent back after signing in with a provider.\nMOBILE_APP_SCHEME=${scheme}\n`

export type Added = {
  app: App
  directory: string
  // Where it listens; a worker listens on nothing.
  port?: number
  areas: string[]
  installed: boolean
}

export async function addApp({
  templates,
  knowledge,
  cwd,
  type,
  framework,
  name = type,
  install,
  childOutput = 'inherit',
}: {
  templates: string
  knowledge: string
  cwd: string
  type: AppType
  // A web app's; Vite when none is given.
  framework?: WebFramework | WorkerKind
  name?: string
  install: boolean
  childOutput?: ChildOutput
}): Promise<Added> {
  const root = findProjectRoot(cwd)
  const config = readConfig(root)

  refuseAdopted(config, 'add', 'the contract, catalogs and ports its apps are wired into')

  if (config.architecture !== 'monorepo') {
    throw new CliError(
      'not_a_workspace',
      'This project is one app, laid out alone. `lore add` grows a workspace.',
    )
  }

  // The app is copied from this CLI's templates, so only the version that wrote the project gives it the
  // dependencies its catalog holds and an API that trusts several web apps.
  const wrote = config.lore
  const running = cliVersion()

  if (wrote !== running) {
    throw new CliError('version_mismatch', mismatch(wrote, running, 'add to it'))
  }

  const project = readJsonc<{ name: string }>(
    await readFile(join(root, 'package.json'), 'utf8'),
  ).name
  const apps = appsOf(config)
  const app: App =
    type === 'web'
      ? { name, type, framework: framework ?? 'vite' }
      : type === 'worker'
        ? { name, type, framework: framework ?? 'lambda' }
        : { name, type }
  const next = [...apps, app]

  validateApps(next, project)

  // A worker reaches the project's data only through the API's internal routes, so it lives beside one.
  if (type === 'worker' && appsOfType(apps, 'api').length === 0) {
    throw new CliError(
      'invalid_input',
      'A worker needs an API in the workspace: it calls the API, and holds no database of its own.',
    )
  }

  const directory = join(root, 'apps', name)

  if (existsSync(directory)) {
    throw new CliError('target_not_empty', `${relative(root, directory)} already exists.`)
  }

  const answers: Answers = { ...config, name: project, types: typesOf(next), apps: next }
  // A project of a company grows from the commit of the company's rules it follows, never from a later one.
  const company =
    config.company === undefined
      ? undefined
      : await companyAt({
          address: config.company.repository,
          revision: config.company.revision,
        }).catch((error: unknown) => {
          throw new CliError(
            'company_unavailable',
            error instanceof Error ? error.message : String(error),
          )
        })
  const journal = new Journal()
  const unwatch = watchInterrupt()

  try {
    const result = await write({
      templates: templatesOf(templates, company),
      knowledge: company === undefined ? knowledge : company,
      root,
      project,
      apps,
      app,
      answers,
      journal,
    })

    if (install) {
      await journal.keep(join(root, 'pnpm-lock.yaml'))
      // The new app is a new importer in the lockfile, which pnpm under CI would otherwise refuse to write.
      await run('pnpm', ['install', '--no-frozen-lockfile'], root, childOutput)
      // Only what this run wrote: the rest of the workspace is the team's, formatted as they left it.
      await run(
        'pnpm',
        [
          'exec',
          'biome',
          'check',
          '--write',
          // Written with forward slashes, which every system takes and a Windows shell needs no quotes for.
          ...result.written.map((path) => relative(root, path).split(sep).join('/')),
        ],
        root,
        childOutput,
      )

      if (templateOf(app) === 'web-vite') {
        await run('pnpm', ['exec', 'tsr', 'generate'], directory, childOutput)
      }
    }

    return { app, directory, port: result.port, areas: result.areas, installed: install }
  } catch (error: unknown) {
    await journal.undo()
    throw error
  } finally {
    unwatch()
    await company?.release()
  }
}

async function write({
  templates,
  knowledge,
  root,
  project,
  apps,
  app,
  answers,
  journal,
}: {
  templates: Templates
  knowledge: Knowledge
  root: string
  project: string
  apps: App[]
  app: App
  answers: Answers
  journal: Journal
}): Promise<{ port?: number; areas: string[]; written: string[] }> {
  const at = (one: App) => join(root, 'apps', one.name)
  const directory = at(app)
  const written = [directory]
  const [api] = appsOfType(apps, 'api')
  const rewrite = async (path: string, change: (text: string) => string) => {
    await journal.keep(path)
    await writeFile(path, change(await readFile(path, 'utf8')))
  }

  journal.creates(directory)
  await copyApp(templates, root, app)
  await applyFeatures(
    directory,
    templateOf(app),
    enabledForApp(enabledFor(answers), [...apps, app], app),
  )
  await applyLanguages(directory, answers.languages, answers.multiLanguage)

  // The first port of its template that no app of the workspace holds, as each one's .env says today. A worker
  // listens on nothing, so it takes none.
  const ports = PORTS[templateOf(app)]
  let port: number | undefined

  if (ports !== undefined) {
    const { key, from, site } = ports
    const held = new Set<number>()

    for (const other of apps) {
      const theirs = PORTS[templateOf(other)]

      if (theirs !== undefined) {
        held.add(Number(envLine(await readEnv(at(other)), theirs.key) ?? theirs.from))
      }
    }

    let free = from

    while (held.has(free)) {
      free += 1
    }

    port = free

    await rewrite(join(directory, '.env.example'), (text) => {
      const withPort = withEnvLine(text, key, String(free))

      return site === undefined ? withPort : withEnvLine(withPort, site, `http://localhost:${free}`)
    })

    // A second API brings its own Postgres, published on the first port no other API's holds.
    if (app.type === 'api') {
      const databases = new Set<number>()

      for (const other of appsOfType(apps, 'api')) {
        databases.add(
          Number(envLine(await readEnv(at(other)), DATABASE_PORT.key) ?? DATABASE_PORT.from),
        )
      }

      let database = DATABASE_PORT.from

      while (databases.has(database)) {
        database += 1
      }

      await rewrite(join(directory, '.env.example'), (text) =>
        withEnvLine(text, DATABASE_PORT.key, String(database)),
      )
    }

    if (templateOf(app) === 'web-next') {
      await rewrite(join(directory, 'package.json'), (text) => {
        const start = readJsonc<{ scripts: { start: string } }>(text).scripts.start

        return setJsonc(
          text,
          ['scripts', 'start'],
          start.replace(`--port ${from}`, `--port ${free}`),
        )
      })
    }
  }

  if (CLIENTS.includes(app.type)) {
    const contract = join(root, 'packages', 'api-contract')

    if (existsSync(contract)) {
      await joinContract(directory)
    } else {
      journal.creates(contract)
      await copyTemplate(templates, join('workspace', 'packages', 'api-contract'), contract)
      await extractContract(root, [app])
      written.push(contract)
    }
  }

  // The workspace's languages are its package's; a workspace whose apps spoke none yet gets the package now.
  if (existsSync(join(directory, 'src', 'i18n', 'locales.ts'))) {
    const i18n = join(root, 'packages', 'i18n')

    if (existsSync(i18n)) {
      await joinI18n(root, directory)
    } else {
      journal.creates(i18n)
      await copyTemplate(templates, join('workspace', 'packages', 'i18n'), i18n)
      await extractI18n(root, [app])
      written.push(i18n)
    }
  }

  // Before the app's own manifest becomes `catalog:`, which is what says the versions it needs.
  const manifest = readJsonc<Parameters<typeof collectCatalog>[0][number]>(
    await readFile(join(directory, 'package.json'), 'utf8'),
  )
  const workspaceYaml = join(root, 'pnpm-workspace.yaml')

  await rewrite(workspaceYaml, (text) => addToCatalogs(text, collectCatalog([manifest])))
  await adaptAppConfig(root, directory)

  const approvals = await takeBuildApprovals(directory)
  await rewrite(workspaceYaml, (text) => addApprovals(text, approvals))

  await rewrite(join(root, 'package.json'), (text) => {
    // A worker has no server to start: its script runs its job once, against the API in its .env.
    const command = app.type === 'worker' ? 'invoke' : 'dev'
    let pkg = setJsonc(text, ['scripts', app.name], `pnpm --filter ${app.name} ${command}`)

    if (app.type === 'api') {
      const dev = readJsonc<{ scripts: { dev: string } }>(pkg).scripts.dev
      pkg = setJsonc(pkg, ['scripts', 'dev'], `${rootDevPrefix(app.name)}${dev}`)
    }

    return pkg
  })

  await writeLocalEnv(directory, app.type)

  // A new worker sends the token the API already holds, which the API's .env gains if it had none.
  if (app.type === 'worker' && api !== undefined) {
    for (const file of ['.env.example', '.env']) {
      await journal.keep(join(at(api), file))
    }
    await shareWorkerToken(at(api), [directory])
  }

  // A new basic API is one more the first API reaches, by the address and the token its .env names.
  if (app.type === 'api' && api !== undefined) {
    for (const file of ['.env.example', '.env']) {
      await journal.keep(join(at(api), file))
    }
    await wireBasicApi(at(api), directory, app.name)
  }

  const origin = `http://localhost:${port}`
  const webs = appsOfType(apps, 'web')
  const mobile = appsOfType(apps, 'mobile')[0]

  for (const file of ['.env.example', '.env']) {
    // A new web app is one more origin for every API to trust.
    for (const each of app.type === 'web' ? appsOfType(apps, 'api') : []) {
      if (!existsSync(join(at(each), file))) {
        continue
      }

      await rewrite(join(at(each), file), (text) => {
        // An API with no web app yet names the template's first web port, which this one may not be on: the first
        // origin is where MCP consent opens, so the first web app replaces it rather than following it.
        const list =
          webs.length === 0
            ? []
            : (envLine(text, 'WEB_ORIGIN') ?? '').split(',').filter((entry) => entry !== '')

        return list.includes(origin)
          ? text
          : withEnvLine(text, 'WEB_ORIGIN', [...list, origin].join(','))
      })
    }

    // A new API trusts the web apps there already, on the ports they hold.
    if (app.type === 'api' && webs.length > 0) {
      const origins: string[] = []

      for (const web of webs) {
        const theirs = PORTS[templateOf(web)]

        if (theirs !== undefined) {
          origins.push(
            `http://localhost:${envLine(await readEnv(at(web)), theirs.key) ?? theirs.from}`,
          )
        }
      }

      await rewrite(join(directory, file), (text) =>
        withEnvLine(text, 'WEB_ORIGIN', origins.join(',')),
      )
    }

    // A mobile app signing in with a provider is sent back by its scheme, which the API was given none of.
    if (
      app.type === 'mobile' &&
      api !== undefined &&
      answers.social.length > 0 &&
      existsSync(join(at(api), file))
    ) {
      await rewrite(join(at(api), file), (text) =>
        /^MOBILE_APP_SCHEME=/m.test(text)
          ? text
          : text.replace(/^(WEB_ORIGIN=.*\n)/m, `$1${SCHEME_BLOCK(schemeFor(project))}`),
      )
    }
  }

  // A client points at the API where it answers now, which may not be where the template said.
  const apiUrl = api === undefined ? undefined : envLine(await readEnv(at(api)), 'API_URL')
  const clientKey = API_URL_KEYS[templateOf(app)]

  if (apiUrl !== undefined && clientKey !== undefined) {
    await rewrite(join(directory, '.env'), (text) => withEnvLine(text, clientKey, apiUrl))
  }

  if (app.type === 'api') {
    await nameCompose(directory, composeName(project, [...apps, app], app))
    await settleMobileScheme(directory, mobile === undefined ? null : schemeFor(project))
  }

  if (app.type === 'mobile') {
    await nameMobileApp(directory, project)
  }

  const lore = join(root, '.lore')

  for (const part of areasFor(answers).flatMap((area) => partsOf(knowledge, area, answers))) {
    if (!existsSync(join(lore, part))) {
      journal.creates(join(lore, part))
    }
  }

  await journal.keep(join(lore, 'INDEX.md'))
  await journal.keep(join(lore, 'config.json'))
  await journal.keep(join(lore, 'SHA256SUMS'))

  const areas = await growContext(knowledge, root, answers)

  return { port, areas, written: [...written, join(lore, 'config.json')] }
}

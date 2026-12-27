import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type App, appDirectory, appsOf, appsOfType, envPrefix, templateOf } from './apps.ts'
import { type ChildOutput, spawnCommand } from './command.ts'
import { type AppType, composeWorkspace, copyTemplate, type Templates } from './compose.ts'
import { type Answers, type Knowledge, writeContext } from './context.ts'
import { applyFeatures, enabledFor } from './features.ts'
import { setJsonc } from './jsonc.ts'
import { applyLanguages } from './languages.ts'
import { schemeFor, targetProblem } from './names.ts'
import { CliError } from './output.ts'

async function rewrite(path: string, change: (text: string) => string): Promise<void> {
  await writeFile(path, change(await readFile(path, 'utf8')))
}

async function nameProject(root: string, name: string): Promise<void> {
  await rewrite(join(root, 'package.json'), (text) => setJsonc(text, ['name'], name))
  await rewrite(join(root, 'README.md'), (text) => text.replace(/^# .*$/m, `# ${name}`))
}

export async function nameMobileApp(app: string, name: string): Promise<void> {
  await rewrite(join(app, 'app.json'), (text) => {
    let result = setJsonc(text, ['expo', 'name'], name)
    result = setJsonc(result, ['expo', 'slug'], name)
    return setJsonc(result, ['expo', 'scheme'], schemeFor(name))
  })
}

const SECRET_LINE = /^JWT_SECRET=.*$/m

const SCHEME_LINES = /^# The mobile app's scheme.*\nMOBILE_APP_SCHEME=.*\n/m

// Social sign-in sends a mobile app back by its scheme, the one app.json was given. Without a mobile app the setting
// names nothing, so it goes. Without social sign-in its marker already took it.
export async function settleMobileScheme(api: string, scheme: string | null): Promise<void> {
  for (const file of ['.env.example', '.env']) {
    const path = join(api, file)

    if (existsSync(path)) {
      await rewrite(path, (text) =>
        scheme === null
          ? text.replace(SCHEME_LINES, '')
          : text.replace(/^MOBILE_APP_SCHEME=.*$/m, `MOBILE_APP_SCHEME=${scheme}`),
      )
    }
  }
}

// `.env` stays out of git, so the example is the committed truth and a fresh project gets a copy it can start with.
// Only the secret differs: a sample value is public, so every generated API draws its own.
export async function writeLocalEnv(app: string, type: AppType): Promise<void> {
  const example = join(app, '.env.example')

  if (!existsSync(example)) {
    return
  }

  let env = await readFile(example, 'utf8')

  // The first API draws the secret its tokens are signed with, and a basic API the token its first API calls it with:
  // each example carries only its own.
  if (type === 'api') {
    env = env
      .replace(SECRET_LINE, `JWT_SECRET=${randomBytes(32).toString('base64url')}`)
      .replace(SERVICE_TOKEN_LINE, `SERVICE_TOKEN=${randomBytes(32).toString('base64url')}`)
  }

  await writeFile(join(app, '.env'), env)
}

const SERVICE_TOKEN_LINE = /^SERVICE_TOKEN=(.*)$/m
const TOKEN_SAMPLE = 'replace-this-with-at-least-32-characters'
const COMMENTED_WORKER_TOKEN = /^# WORKER_TOKEN=.*$/m
const WORKER_TOKEN_LINE = /^WORKER_TOKEN=(.*)$/m

// The API's internal routes answer only WORKER_TOKEN, and every worker sends it. The API's example names it, so a
// fresh copy works with the workers' examples; the .env files share one drawn for this project, or the one the API
// already holds when a worker joins later.
export async function shareWorkerToken(api: string, workers: string[]): Promise<void> {
  const example = join(api, '.env.example')

  await rewrite(example, (text) => {
    if (WORKER_TOKEN_LINE.test(text)) {
      return text
    }
    if (!COMMENTED_WORKER_TOKEN.test(text)) {
      throw new Error(`${example} no longer carries a WORKER_TOKEN line`)
    }
    return text.replace(COMMENTED_WORKER_TOKEN, `WORKER_TOKEN=${TOKEN_SAMPLE}`)
  })

  const env = join(api, '.env')
  const held = existsSync(env)
    ? WORKER_TOKEN_LINE.exec(await readFile(env, 'utf8'))?.[1]
    : undefined
  const token =
    held !== undefined && held !== TOKEN_SAMPLE ? held : randomBytes(32).toString('base64url')

  for (const file of [env, ...workers.map((worker) => join(worker, '.env'))]) {
    if (!existsSync(file)) {
      continue
    }

    await rewrite(file, (text) =>
      WORKER_TOKEN_LINE.test(text) || COMMENTED_WORKER_TOKEN.test(text)
        ? text
            .replace(WORKER_TOKEN_LINE, `WORKER_TOKEN=${token}`)
            .replace(COMMENTED_WORKER_TOKEN, `WORKER_TOKEN=${token}`)
        : `${text.trimEnd()}\nWORKER_TOKEN=${token}\n`,
    )
  }
}

// The first API reaches a basic API by its address and its SERVICE_TOKEN (.lore/features/apis/api/wiring.md): its
// example names both, with a sample token, and its .env holds the one the basic API's .env drew.
export async function wireBasicApi(first: string, basic: string, name: string): Promise<void> {
  const prefix = envPrefix(name)
  const held = await readFile(join(basic, '.env'), 'utf8')
  const port = /^PORT=(.*)$/m.exec(held)?.[1]
  const token = SERVICE_TOKEN_LINE.exec(held)?.[1]

  if (port === undefined || token === undefined) {
    throw new Error(`${join(basic, '.env')} no longer carries a PORT and a SERVICE_TOKEN line`)
  }

  for (const [file, value] of [
    ['.env.example', TOKEN_SAMPLE],
    ['.env', token],
  ] as const) {
    const path = join(first, file)

    if (!existsSync(path)) {
      continue
    }

    await rewrite(path, (text) => {
      const lines = { URL: `http://localhost:${port}`, TOKEN: value }

      if (new RegExp(`^${prefix}_URL=`, 'm').test(text)) {
        return Object.entries(lines).reduce(
          (current, [key, line]) =>
            current.replace(new RegExp(`^${prefix}_${key}=.*$`, 'm'), `${prefix}_${key}=${line}`),
          text,
        )
      }

      return `${text.trimEnd()}\n\n# How this API calls ${name}: its address, and the SERVICE_TOKEN ${name}'s .env holds.\n${prefix}_URL=${lines.URL}\n${prefix}_TOKEN=${lines.TOKEN}\n`
    })
  }
}

// The first API's database is the project's, and each one after it is named after the API as well.
export function composeName(project: string, apps: App[], api: App): string {
  const [first] = appsOfType(apps, 'api')

  return first === undefined || first.name === api.name ? project : `${project}-${api.name}`
}

// Compose names the container and volume after the project; without this, every workspace's apps/api is `api`
// and a second project's database replaces the first's.
export async function nameCompose(api: string, name: string): Promise<void> {
  await rewrite(join(api, 'docker-compose.yml'), (text) => {
    if (!/^name: .*$/m.test(text)) {
      throw new Error(`${join(api, 'docker-compose.yml')} no longer carries a top-level name`)
    }
    return text.replace(/^name: .*$/m, `name: ${name}`)
  })
}

// Ctrl+C reaches the child and Lore alike. While a listener exists Lore is not killed outright, so the run that
// was stopped returns, its failure removes the half-written project, and the next run starts from nothing.
let interrupted = false

function interrupt(): void {
  interrupted = true
}

// From here until the returned function is called, Ctrl+C stops the next step instead of Lore itself.
export function watchInterrupt(): () => void {
  interrupted = false
  process.on('SIGINT', interrupt)

  return () => process.off('SIGINT', interrupt)
}

function stopIfInterrupted(): void {
  if (interrupted) {
    throw new CliError('interrupted', 'Interrupted. Nothing was kept.')
  }
}

export async function run(
  command: string,
  args: string[],
  cwd: string,
  output: ChildOutput,
): Promise<void> {
  stopIfInterrupted()

  const result = await spawnCommand(command, args, { cwd, output })

  // Ctrl+C reaches the child too, which says so either by dying of the signal or, as pnpm does, by catching it and
  // exiting with 130.
  if (result.signal === 'SIGINT' || result.status === 130) {
    interrupted = true
  }

  stopIfInterrupted()

  if (result.status !== 0) {
    const why =
      result.error?.message ??
      (result.signal !== null ? `stopped by ${result.signal}` : `exit code ${result.status}`)

    throw new Error(`${command} ${args.join(' ')} failed in ${cwd}: ${why}`)
  }
}

// Only what this run wrote goes: a directory it created, or the contents of the empty one it was given.
async function discard(target: string, created: boolean): Promise<void> {
  if (created) {
    await rm(target, { recursive: true, force: true })
    return
  }

  for (const entry of await readdir(target).catch(() => [])) {
    await rm(join(target, entry), { recursive: true, force: true })
  }
}

export async function generate({
  templates,
  knowledge,
  target,
  answers,
  install,
  childOutput = 'inherit',
}: {
  templates: Templates
  knowledge: Knowledge
  target: string
  answers: Answers
  install: boolean
  childOutput?: ChildOutput
}): Promise<void> {
  const occupied = targetProblem(target)

  if (occupied !== undefined) {
    throw new CliError('target_not_empty', occupied)
  }

  const created = !existsSync(target)
  const unwatch = watchInterrupt()

  try {
    await write({ templates, knowledge, target, answers, install, childOutput })
  } catch (error: unknown) {
    await discard(target, created)
    throw error
  } finally {
    unwatch()
  }
}

async function write({
  templates,
  knowledge,
  target,
  answers,
  install,
  childOutput,
}: {
  templates: Templates
  knowledge: Knowledge
  target: string
  answers: Answers
  install: boolean
  childOutput: ChildOutput
}): Promise<void> {
  const apps = appsOf(answers)
  const [only] = apps

  if (answers.architecture === 'alone' && only !== undefined) {
    await copyTemplate(templates, templateOf(only), target)
    await applyFeatures(target, templateOf(only), enabledFor(answers))
    await applyLanguages(target, answers.languages, answers.multiLanguage)
    await nameProject(target, answers.name)
    await writeLocalEnv(target, only.type)

    if (only.type === 'api') {
      await nameCompose(target, answers.name)
    }

    if (only.type === 'mobile') {
      await nameMobileApp(target, answers.name)
    }
  } else {
    const at = (app: { name: string }) => join(target, 'apps', app.name)

    await composeWorkspace({
      templates,
      target,
      apps,
      features: enabledFor(answers),
      languages: answers.languages,
      multiLanguage: answers.multiLanguage,
    })
    await nameProject(target, answers.name)

    for (const app of apps) {
      await writeLocalEnv(at(app), app.type)
    }

    for (const api of appsOfType(apps, 'api')) {
      await nameCompose(at(api), composeName(answers.name, apps, api))
      await settleMobileScheme(
        at(api),
        answers.types.includes('mobile') ? schemeFor(answers.name) : null,
      )
    }

    for (const mobile of appsOfType(apps, 'mobile')) {
      await nameMobileApp(at(mobile), answers.name)
    }

    const [api, ...basics] = appsOfType(apps, 'api')
    const workers = appsOfType(apps, 'worker')

    if (api !== undefined) {
      for (const basic of basics) {
        await wireBasicApi(at(api), at(basic), basic.name)
      }
    }

    if (api !== undefined && workers.length > 0) {
      await shareWorkerToken(at(api), workers.map(at))
    }
  }

  await writeContext(knowledge, target, answers)

  // The branch flow starts from main, whatever the machine's init.defaultBranch says.
  await run('git', ['init', '--quiet', '--initial-branch=main'], target, childOutput)

  if (install) {
    await run('pnpm', ['install'], target, childOutput)
    // Rewriting the contract import changes import grouping and line length; only the formatter can settle both.
    await run('pnpm', ['exec', 'biome', 'check', '--write'], target, childOutput)

    // The route tree is generated from the route files, and cutting MCP removed one.
    for (const web of apps.filter((app) => templateOf(app) === 'web-vite')) {
      await run(
        'pnpm',
        ['exec', 'tsr', 'generate'],
        appDirectory(target, answers.architecture, web),
        childOutput,
      )
    }
  }
}

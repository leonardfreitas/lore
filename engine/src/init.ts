import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import { parseArgs } from 'node:util'
import {
  type App,
  defaultApps,
  parseApp,
  parseTypeEntry,
  type TypeEntry,
  typesOf,
  type WebFramework,
} from './apps.ts'
import type { Asker } from './asker.ts'
import type { AppType } from './compose.ts'
import { type Answers, writeContext } from './context.ts'
import { isPrumoProject } from './convert.ts'
import { CliError } from './output.ts'
import {
  ANSWER_OPTIONS,
  answerFlags,
  type ConventionFlags,
  resolveConventions,
} from './questions.ts'

// An app found in a project Lore did not generate: what it is, where it lives and what it is built with, and, when
// that is not what Lore's conventions are written for, the warning that says so.
export type Found = App & { path: string; stack: string; warning?: string }

export type Detected = {
  name: string
  architecture: Answers['architecture']
  apps: Found[]
  warnings: string[]
}

type Stack = { type: AppType; framework?: WebFramework; stack: string; lore: boolean }

// What a package depends on says what it is. The first match wins, so a package is read as its most specific
// framework: an Expo app depends on react-native, and a Next app may serve itself through Express.
const STACKS: { needs: string[]; is: Stack }[] = [
  { needs: ['expo'], is: { type: 'mobile', stack: 'Expo', lore: true } },
  {
    needs: ['react-native'],
    is: { type: 'mobile', stack: 'React Native without Expo', lore: false },
  },
  { needs: ['next'], is: { type: 'web', framework: 'next', stack: 'Next.js', lore: true } },
  { needs: ['astro'], is: { type: 'web', framework: 'astro', stack: 'Astro', lore: true } },
  { needs: ['nuxt'], is: { type: 'web', framework: 'next', stack: 'Nuxt', lore: false } },
  {
    needs: ['@remix-run/react'],
    is: { type: 'web', framework: 'next', stack: 'Remix', lore: false },
  },
  {
    needs: ['@sveltejs/kit'],
    is: { type: 'web', framework: 'next', stack: 'SvelteKit', lore: false },
  },
  {
    needs: ['@angular/core'],
    is: { type: 'web', framework: 'vite', stack: 'Angular', lore: false },
  },
  { needs: ['svelte'], is: { type: 'web', framework: 'vite', stack: 'Svelte', lore: false } },
  { needs: ['vue'], is: { type: 'web', framework: 'vite', stack: 'Vue', lore: false } },
  {
    needs: ['react-scripts'],
    is: { type: 'web', framework: 'vite', stack: 'Create React App', lore: false },
  },
  {
    needs: ['vite', 'react'],
    is: { type: 'web', framework: 'vite', stack: 'Vite + React', lore: true },
  },
  { needs: ['fastify'], is: { type: 'api', stack: 'Fastify', lore: true } },
  { needs: ['@nestjs/core'], is: { type: 'api', stack: 'NestJS', lore: false } },
  { needs: ['express'], is: { type: 'api', stack: 'Express', lore: false } },
  { needs: ['koa'], is: { type: 'api', stack: 'Koa', lore: false } },
  { needs: ['hono'], is: { type: 'api', stack: 'Hono', lore: false } },
]

// What Lore's conventions for each kind of app are written for.
const EXPECTED: Record<string, string> = {
  api: 'Fastify',
  'web-vite': 'Vite + React',
  'web-next': 'Next.js',
  'web-astro': 'Astro + React',
  mobile: 'Expo',
}

type Manifest = {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  workspaces?: string[] | { packages?: string[] }
}

function readManifest(directory: string): Manifest | undefined {
  const path = join(directory, 'package.json')

  if (!existsSync(path)) {
    return undefined
  }

  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Manifest
  } catch {
    throw new CliError('invalid_input', `${path} is not valid JSON.`)
  }
}

export function stackOf(manifest: Manifest): Stack | undefined {
  const depends = { ...manifest.dependencies, ...manifest.devDependencies }

  return STACKS.find(({ needs }) => needs.every((name) => Object.hasOwn(depends, name)))?.is
}

// The package globs a workspace declares, in pnpm-workspace.yaml or in package.json, or undefined when it is none.
function workspaceGlobs(root: string, manifest: Manifest): string[] | undefined {
  const yaml = join(root, 'pnpm-workspace.yaml')

  if (existsSync(yaml)) {
    const lines = readFileSync(yaml, 'utf8').split('\n')
    const start = lines.findIndex((line) => /^packages:\s*$/.test(line))
    const globs: string[] = []

    for (const line of start === -1 ? [] : lines.slice(start + 1)) {
      const item = /^\s+-\s*['"]?([^'"#]+?)['"]?\s*(#.*)?$/.exec(line)

      if (item?.[1] !== undefined) {
        globs.push(item[1])
      } else if (line.trim() !== '' && !line.trim().startsWith('#')) {
        break
      }
    }

    return globs
  }

  const { workspaces } = manifest

  return Array.isArray(workspaces) ? workspaces : workspaces?.packages
}

const SKIPPED = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.turbo'])

function directoriesIn(directory: string): string[] {
  if (!existsSync(directory) || !statSync(directory).isDirectory()) {
    return []
  }

  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !SKIPPED.has(entry.name))
    .map((entry) => join(directory, entry.name))
}

// The directories a glob names: `apps/*` one level down, `apps/**` every level, anything else the path itself.
function expand(root: string, glob: string): string[] {
  const parts = glob.replace(/\/+$/, '').split('/')
  let found = [root]

  for (const part of parts) {
    if (part === '**') {
      const all: string[] = []
      const walk = (directory: string, depth: number): void => {
        all.push(directory)

        if (depth < 4) {
          for (const each of directoriesIn(directory)) {
            walk(each, depth + 1)
          }
        }
      }

      for (const directory of found) {
        walk(directory, 0)
      }

      found = all
    } else if (part === '*') {
      found = found.flatMap(directoriesIn)
    } else {
      found = found.map((directory) => join(directory, part))
    }
  }

  return found.filter((directory) => existsSync(join(directory, 'package.json')))
}

function warningFor(app: Found, stack: Stack): string | undefined {
  if (stack.lore) {
    return undefined
  }

  const expected =
    EXPECTED[app.type === 'web' ? `web-${app.framework ?? 'vite'}` : app.type] ?? app.type
  const where = app.path === '.' ? 'This project' : app.path

  return `${where} is built with ${stack.stack}, and Lore's ${app.type} conventions with ${expected}. They become where it is going; the framework itself changes only when you ask (.lore/core/adoption.md).`
}

/** A project's name: its package.json's without a scope, or its folder's. `lore learn` keys its record by it. */
export function projectNameOf(root: string, manifest = readManifest(root)): string {
  return (manifest?.name ?? basename(root)).replace(/^@[^/]+\//, '')
}

// What the project holds, read from its manifests: the apps of its workspace, or the one app it is.
export function detect(root: string): Detected {
  const manifest = readManifest(root)

  if (manifest === undefined) {
    throw new CliError(
      'not_a_project',
      existsSync(root) && readdirSync(root).length === 0
        ? 'This directory is empty. `lore init` adopts a project that exists; `lore new .` generates one here.'
        : 'No package.json here. `lore init` adopts a JavaScript or TypeScript project from its root.',
    )
  }

  const name = projectNameOf(root, manifest)
  const globs = workspaceGlobs(root, manifest)
  const architecture: Answers['architecture'] = globs === undefined ? 'alone' : 'monorepo'
  const directories =
    globs === undefined
      ? [root]
      : [
          ...new Set(
            globs
              .filter((glob) => !glob.startsWith('!'))
              .flatMap((glob) => expand(root, glob))
              .filter((directory) => directory !== root),
          ),
        ].sort()
  const apps: Found[] = []

  for (const directory of directories) {
    const stack = stackOf(readManifest(directory) ?? {})

    if (stack === undefined) {
      continue
    }

    // Written with `/` on every system, so the config reads the same wherever the project is opened.
    const path = relative(root, directory).split(sep).join('/') || '.'
    const app: Found = {
      name: architecture === 'alone' ? stack.type : basename(directory),
      type: stack.type,
      ...(stack.framework === undefined ? {} : { framework: stack.framework }),
      path,
      stack: stack.stack,
    }
    const warning = warningFor(app, stack)

    apps.push(warning === undefined ? app : { ...app, warning })
  }

  return {
    name,
    architecture,
    apps,
    warnings: apps.flatMap((app) => (app.warning === undefined ? [] : [app.warning])),
  }
}

export type InitFlags = ConventionFlags & {
  types: string | undefined
  apps: string[] | undefined
  alone: boolean
  monorepo: boolean
}

// `lore init`'s arguments as the CLI and the Desktop both pass them: `lore new`'s answers, and what to do instead.
export function parseInitArgs(args: string[]): {
  flags: InitFlags
  detect: boolean
  prompt: boolean
  force: boolean
} {
  const { values } = parseArgs({
    args,
    options: {
      ...ANSWER_OPTIONS,
      detect: { type: 'boolean', default: false },
      prompt: { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
    },
  })

  return {
    flags: answerFlags(values),
    detect: values.detect,
    prompt: values.prompt,
    force: values.force,
  }
}

// The asker `lore init` needs beyond `lore new`'s: whether what was found is what the project holds.
export type InitAsker = Asker & {
  confirmFound: (found: Found[]) => Promise<boolean>
  // Said once before `lore new`'s questions, which here choose conventions rather than code.
  introduceConventions: () => void
}

export type Adoption = Answers & { apps: App[]; warnings: string[] }

// An app passed as a flag takes the place and framework of the app found under its name, or else of the first app of
// its type not yet taken, when there is one.
function placed(apps: App[], found: Found[]): App[] {
  const taken = new Set<Found>()

  return apps.map((app) => {
    const free = found.filter((each) => !taken.has(each) && each.type === app.type)
    const same = free.find((each) => each.name === app.name) ?? free[0]

    if (same === undefined) {
      return app.type === 'web' && app.framework === undefined ? { ...app, framework: 'vite' } : app
    }

    taken.add(same)

    return {
      ...app,
      framework: app.type === 'web' ? (app.framework ?? same.framework) : undefined,
      path: same.path,
    }
  })
}

function clean(app: App): App {
  const { name, type, framework, path } = app

  return {
    name,
    type,
    ...(framework === undefined ? {} : { framework }),
    ...(path === undefined ? {} : { path }),
  }
}

export async function resolveAdoption(
  root: string,
  flags: InitFlags,
  asker: InitAsker | undefined,
): Promise<Adoption> {
  if (flags.alone && flags.monorepo) {
    throw new CliError('invalid_input', 'Choose --alone or --monorepo, not both.')
  }

  if (existsSync(join(root, '.lore'))) {
    throw new CliError(
      'already_lore',
      existsSync(join(root, '.lore', 'config.json'))
        ? 'This project already follows Lore: .lore/config.json is here.'
        : 'This project already has a .lore/ folder. Move it aside before `lore init`.',
    )
  }

  // `lore init` converts a Prumo project before it ever gets here; only the Desktop, which does not convert, does.
  if (isPrumoProject(root)) {
    throw new CliError(
      'prumo_project',
      'This is a Prumo project. Convert it to Lore by running `lore init` in its folder, then add it here.',
    )
  }

  const detected = detect(root)
  const named = (flags.apps ?? []).map(parseApp)
  let apps: App[]
  let architecture = detected.architecture

  if (flags.types !== undefined || named.length > 0) {
    const entries: TypeEntry[] = (flags.types ?? '')
      .split(',')
      .map((type) => type.trim())
      .filter((type) => type !== '')
      .map((type) => parseTypeEntry(type, '--types'))

    apps = placed([...defaultApps(entries), ...named], detected.apps)
  } else if (
    asker !== undefined &&
    detected.apps.length > 0 &&
    (await asker.confirmFound(detected.apps))
  ) {
    apps = detected.apps
  } else if (asker !== undefined) {
    // What was found was wrong, so a web app's framework is asked too, offering the one found first.
    apps = []

    for (const app of placed(defaultApps(await asker.types()), detected.apps)) {
      apps.push(
        app.type === 'web'
          ? {
              ...app,
              framework: await asker.framework(app.name, app.framework as WebFramework | undefined),
            }
          : app,
      )
    }
  } else if (detected.apps.length > 0) {
    apps = detected.apps
  } else {
    throw new CliError(
      'needs_input',
      'No api, web or mobile app was recognized in this project. Pass --types, as in --types api,web:next.',
    )
  }

  if (flags.alone || flags.monorepo) {
    architecture = flags.monorepo ? 'monorepo' : 'alone'
  }

  if (apps.length > 1) {
    if (flags.alone) {
      throw new CliError(
        'invalid_input',
        '--alone holds a single type; several apps make a workspace.',
      )
    }
    architecture = 'monorepo'
  }

  apps = apps.map(clean)

  const types = typesOf(apps)
  asker?.introduceConventions()

  const conventions = await resolveConventions(types, flags, asker)
  // A warning about an app's framework stands only for an app that is still part of the answer.
  const kept = detected.apps.flatMap((found) =>
    found.warning !== undefined && apps.some((app) => app.path === found.path)
      ? [found.warning]
      : [],
  )

  return {
    name: detected.name,
    types,
    apps,
    architecture,
    ...conventions,
    warnings: [...kept, ...conventions.warnings],
    adopted: true,
  }
}

// Only context: `.lore/`, `.context/` and the assistants' entry files. Nothing the project runs changes.
export async function adopt(knowledge: string, root: string, adoption: Adoption): Promise<void> {
  const { warnings: _, ...answers } = adoption

  await writeContext(knowledge, root, answers)
}

// What the developer hands their assistant once Lore is in: a survey that changes no code, and leaves the team to
// choose what to bring in first. One text, the CLI's, wherever it is shown.
export const ADOPTION_PROMPT = `Lore was just installed in this project, which was built without it. Read AGENTS.md, .lore/INDEX.md, .lore/core/adoption.md and .lore/core/context.md, then survey the project against them. Change no code in this conversation.

1. Find what this project does differently from .lore/ on purpose: a library, a layout or a naming it keeps consistently. Add the rules AGENTS.md and CLAUDE.md held before Lore, which still follow its lines in them. Propose each as a rule for .context/, one line each, and write the ones I confirm, as .lore/core/context.md says.
2. Then answer with a map of where the project stands apart from the conventions, largest first: what it is, where, and what bringing it in would take. I will choose what to tackle; from then on, follow .lore/core/adoption.md.

Answer in the language I usually write to you in, whatever this prompt's.`

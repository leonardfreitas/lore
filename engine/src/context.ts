import { existsSync, readdirSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type App, appsOf, type Template, templateOf } from './apps.ts'
import type { AppType } from './compose.ts'
import { cutFeatures, enabledFor, type SignInMethod, type SocialProvider } from './features.ts'
import type { Language } from './languages.ts'
import { filesUnder, updateSums, writeSums, writeWorkflow } from './sums.ts'
import { cliVersion } from './version.ts'

export type Answers = {
  name: string
  types: AppType[]
  // Absent, the apps are one per type, named after it: what every project held before apps had names.
  apps?: App[]
  architecture: 'alone' | 'monorepo'
  multiTenant: boolean
  // Whether the project speaks its languages from messages, or one language written where it is shown; from 0.10.0.
  // Before it, one: English, written in each component.
  multiLanguage: boolean
  // The languages the project speaks, its base first: one, when it speaks one. From 0.10.0; before it, English.
  languages: Language[]
  mcp: boolean
  // How a person signs in; from 0.9.0. Before it, a password and only that.
  signIn: SignInMethod[]
  email: boolean
  social: SocialProvider[]
  // A project built before Lore, which `lore init` gave its conventions to; from 1.0.0. Absent, `lore new` made it.
  adopted?: boolean
  // Who opens the accounts: each person, or the staff; from 1.3.0. Absent, each person, as before it.
  accounts?: Accounts
  // The company whose rules the project follows, and the commit of them it follows; from 1.5.0. Absent, Lore's alone.
  company?: CompanyLink
}

export type CompanyLink = { repository: string; revision: string }

/**
 * Where a project's rules come from: the folder of Lore's layers, or, for a project of a company, the company's copy
 * of them and its own rules on top (`.lore/lore/` and `.lore/company/` of its repository).
 */
export type Knowledge = string | { lore: string; company: string }

type Sources = { lore: string; company?: string }

function sourcesOf(knowledge: Knowledge): Sources {
  return typeof knowledge === 'string' ? { lore: knowledge } : knowledge
}

// A company's parts keep its folder's name in a project, so where a rule came from is in its path.
const COMPANY = 'company/'

function sourceOf(sources: Sources, part: string): string {
  return part.startsWith(COMPANY) && sources.company !== undefined
    ? join(sources.company, part.slice(COMPANY.length))
    : join(sources.lore, part)
}

// A file of Lore's that the company wrote at the same path does not arrive: the company's takes its place.
function replaced(sources: Sources, part: string, file: string): boolean {
  return (
    sources.company !== undefined &&
    !part.startsWith(COMPANY) &&
    existsSync(join(sources.company, part, file))
  )
}

// The files of a part that a project receives: its documents, but those the company replaced.
function filesOf(sources: Sources, part: string): string[] {
  return markdownIn(sourceOf(sources, part)).filter((file) => !replaced(sources, part, file))
}

export type Accounts = 'self' | 'staff'

const CLIENTS: AppType[] = ['web', 'mobile']

export function areasFor(answers: Answers): string[] {
  const has = (type: AppType) => answers.types.includes(type)

  // Each type, and what several share. What a project may have besides is a feature, inside these areas.
  return [
    'core',
    ...(has('api') ? ['api', 'database'] : []),
    ...(CLIENTS.some(has) ? ['client'] : []),
    ...(has('web') ? ['web'] : []),
    ...(has('mobile') ? ['mobile'] : []),
    ...(has('worker') ? ['worker'] : []),
    ...(answers.architecture === 'monorepo' ? ['monorepo'] : []),
  ]
}

// The rules split into layers (plan.md, step 5). An area's rules sit at the same path under each layer: its part of
// the base, its defaults, how each of Lore's features the project has works, and how each library the project uses
// fulfils them. A library's file repeats the path of the rule it fulfils, in the base, the defaults or a feature, and
// ships only beside it: a framework's `languages.md` reaches only a project that speaks several. What sits under the
// area's own folder is about Lore itself, as `core/context.md`.

// Each folder of `features/`, and whether a project has it.
const FEATURE_LAYERS: Record<string, (answers: Answers) => boolean> = {
  auth: () => true,
  codes: (answers) => enabledFor(answers).codes,
  email: (answers) => enabledFor(answers).mail,
  phone: (answers) => enabledFor(answers).sms,
  social: (answers) => enabledFor(answers).social,
  staff: (answers) => enabledFor(answers).staff,
  mcp: (answers) => answers.mcp,
  tenancy: (answers) => answers.multiTenant,
  languages: (answers) => answers.multiLanguage,
  workers: (answers) => answers.types.includes('worker'),
  apis: (answers) => appsOf(answers).filter((app) => app.type === 'api').length > 1,
}

// The libraries every project is built on, and those each template adds: each names a folder of `libs/`. Sentry is
// not installed, and its rules ship anyway, since they say how to install it.
const COMMON_LIBRARIES = ['typescript', 'biome', 'pnpm']

const LIBRARIES: Record<Template, string[]> = {
  api: ['swc', 'tsyringe', 'fastify', 'zod', 'mikroorm', 'postgres', 'vitest', 'sentry', 'ses'],
  'web-vite': [
    'vite',
    'react',
    'tanstack-query',
    'tanstack-router',
    'shadcn',
    'react-hook-form',
    'zod',
    'vitest',
  ],
  'web-next': ['next', 'react', 'tanstack-query', 'shadcn', 'react-hook-form', 'zod', 'vitest'],
  'web-astro': ['astro', 'react', 'tanstack-query', 'shadcn', 'react-hook-form', 'zod', 'vitest'],
  mobile: [
    'expo',
    'react',
    'tanstack-query',
    'nativewind',
    'mmkv',
    'react-hook-form',
    'zod',
    'jest',
  ],
  'worker-lambda': ['esbuild', 'aws-sam', 'vitest'],
  'worker-vps': ['esbuild', 'croner', 'docker', 'vitest'],
}

function librariesOf(answers: Answers): string[] {
  const templates = appsOf(answers).map(templateOf)

  return [
    ...new Set([...COMMON_LIBRARIES, ...templates.flatMap((template) => LIBRARIES[template])]),
  ]
}

function markdownIn(folder: string): string[] {
  return existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.md')) : []
}

// The folders of an area that hold its rules, as opposed to how a library fulfils them. A company's sit beside Lore's,
// in every layer but the base, which no company replaces.
function rulePartsOf(sources: Sources, area: string, answers: Answers): string[] {
  const features = Object.keys(FEATURE_LAYERS).filter((feature) =>
    FEATURE_LAYERS[feature]?.(answers),
  )
  const replaceable = [
    `defaults/${area}`,
    ...features.map((feature) => `features/${feature}/${area}`),
  ]

  return [
    area,
    `base/${area}`,
    ...replaceable,
    ...(sources.company === undefined ? [] : replaceable.map((part) => `${COMPANY}${part}`)),
  ].filter((part) => filesOf(sources, part).length > 0)
}

// The names of the files whose rules a project of these answers receives in this area.
function rulesOf(sources: Sources, area: string, answers: Answers): Set<string> {
  return new Set(rulePartsOf(sources, area, answers).flatMap((part) => filesOf(sources, part)))
}

/** Where an area sits in Lore's knowledge base, and in a project's `.lore/`, at the same paths. */
export function partsOf(knowledge: Knowledge, area: string, answers: Answers): string[] {
  const sources = sourcesOf(knowledge)
  const rules = rulesOf(sources, area, answers)
  const libraries = librariesOf(answers).map((library) => `libs/${library}/${area}`)
  const parts = [
    ...rulePartsOf(sources, area, answers),
    ...[
      ...libraries,
      ...(sources.company === undefined ? [] : libraries.map((part) => `${COMPANY}${part}`)),
    ].filter((part) => filesOf(sources, part).some((file) => rules.has(file))),
  ]

  // Every area has its own folder or a part in some layer: none at all is a knowledge base missing a piece.
  if (parts.length === 0) {
    throw new Error(`Lore's knowledge base has nothing for the area ${area}, in ${sources.lore}.`)
  }

  return parts
}

// An area is copied part by part, a library's files only beside the rules they fulfil, then what it says about a
// feature the project left out is cut, as in a README.
async function copyArea(
  sources: Sources,
  lore: string,
  area: string,
  parts: string[],
  answers: Answers,
) {
  const rules = rulesOf(sources, area, answers)

  for (const part of parts) {
    await copyPart(sources, lore, part, answers)

    if (part.startsWith('libs/') || part.startsWith(`${COMPANY}libs/`)) {
      for (const file of markdownIn(join(lore, part)).filter((name) => !rules.has(name))) {
        await rm(join(lore, part, file))
      }
    }
  }
}

async function copyPart(sources: Sources, lore: string, area: string, answers: Answers) {
  const enabled = enabledFor(answers)

  await cp(sourceOf(sources, area), join(lore, area), { recursive: true })

  for (const file of markdownIn(join(lore, area)).filter((name) => replaced(sources, area, name))) {
    await rm(join(lore, area, file))
  }

  // How code written before Lore is brought to its conventions, which a project it generated has no use for.
  if (!answers.adopted) {
    await rm(join(lore, area, 'adoption.md'), { force: true })
  }

  for (const file of (await readdir(join(lore, area))).filter((f) => f.endsWith('.md'))) {
    const path = join(lore, area, file)
    const text = await readFile(path, 'utf8')
    const features = cutFeatures(text, enabled, path)
    // A project of one language has its routes at `app/(auth)/`, not under `app/[locale]/`.
    const cut = answers.multiLanguage ? features : features.replaceAll('[locale]/', '')

    if (cut !== text) {
      await writeFile(path, cut)
    }
  }
}

async function titleOf(path: string): Promise<string> {
  const firstLine = (await readFile(path, 'utf8')).split('\n', 1)[0] ?? ''

  return firstLine.replace(/^#\s*/, '')
}

// The index lists every file of every area the project holds. It is the tool's file, so it is always rewritten. In an
// area split into layers, the files of one subject sit together, the base's first: `transactions.md` from the base,
// then its defaults, then each library's.
async function writeIndex(
  knowledge: Knowledge,
  lore: string,
  areas: string[],
  answers: Answers,
): Promise<void> {
  const lines: string[] = []

  for (const area of areas) {
    const files: { part: number; path: string; name: string }[] = []

    for (const [part, folder] of partsOf(knowledge, area, answers).entries()) {
      if (!existsSync(join(lore, folder))) continue

      for (const name of (await readdir(join(lore, folder))).filter((f) => f.endsWith('.md'))) {
        files.push({ part, path: `${folder}/${name}`, name })
      }
    }

    files.sort((a, b) => a.name.localeCompare(b.name) || a.part - b.part)

    for (const { path } of files) {
      lines.push(`- [${path}](${path}): ${await titleOf(join(lore, path))}`)
    }
  }

  await writeFile(join(lore, 'INDEX.md'), `# Conventions\n\n${lines.join('\n')}\n`)
}

async function writeConfig(lore: string, answers: Answers): Promise<void> {
  // The version that wrote the project, so a tool reading it can tell a project made by an older Lore.
  const config = {
    lore: cliVersion(),
    types: answers.types,
    // Every app, with the framework of each web app, which nothing else records.
    apps: appsOf(answers),
    architecture: answers.architecture,
    multiTenant: answers.multiTenant,
    multiLanguage: answers.multiLanguage,
    languages: answers.languages,
    mcp: answers.mcp,
    signIn: answers.signIn,
    email: answers.email,
    social: answers.social,
    ...(answers.adopted ? { adopted: true } : {}),
    accounts: answers.accounts ?? 'self',
    ...(answers.company === undefined ? {} : { company: answers.company }),
  }

  await writeFile(join(lore, 'config.json'), `${JSON.stringify(config, null, 2)}\n`)
}

export async function writeContext(
  knowledge: Knowledge,
  root: string,
  answers: Answers,
): Promise<void> {
  const lore = join(root, '.lore')
  const areas = areasFor(answers)

  await mkdir(lore, { recursive: true })

  for (const area of areas) {
    await copyArea(sourcesOf(knowledge), lore, area, partsOf(knowledge, area, answers), answers)
  }

  await writeIndex(knowledge, lore, areas, answers)
  await writeConfig(lore, answers)
  await writeSums(lore, 'project')

  // The project's own rules start with an empty index; from here on `.context/` is the team's, and the assistant's
  // that writes in it as `core/context.md` says. An adopted project that already kept one keeps it.
  const index = join(root, '.context', 'INDEX.md')

  await mkdir(join(root, '.context'), { recursive: true })

  if (!existsSync(index)) {
    await writeFile(
      index,
      '# Project rules\n\nThe rules this project decided for itself, one line per file. Where one disagrees with `.lore/`, it wins; `.lore/core/context.md` says when one is written here.\n',
    )
  }

  await writeEntryFiles(root, answers)
  // The CI's check that `.lore/` is as Lore wrote it (`sums.ts`).
  await writeWorkflow(root, 'project')
}

// Where an assistant starts: AGENTS.md points into `.context/` and `.lore/`, and CLAUDE.md imports it. An adopted
// project's own AGENTS.md keeps what it said, below the pointer, and its CLAUDE.md gains the import.
async function writeEntryFiles(root: string, answers: Answers): Promise<void> {
  const pointer = `This project's rules live in two places. Read both indexes before changing how something is done:

- [\`.context/INDEX.md\`](.context/INDEX.md): the rules this project decided for itself. **They win wherever they disagree with \`.lore/\`.** [\`.lore/core/context.md\`](.lore/core/context.md) says when a new one is written there.
- [\`.lore/INDEX.md\`](.lore/INDEX.md): the conventions Lore ships.
${
  answers.adopted
    ? `
This project was built before Lore, so \`.lore/\` describes where it is going rather than where it is. [\`.lore/core/adoption.md\`](.lore/core/adoption.md) says how it gets there, one request at a time.
`
    : ''
}`
  const agents = join(root, 'AGENTS.md')
  const claude = join(root, 'CLAUDE.md')
  const before = answers.adopted && existsSync(agents) ? await readFile(agents, 'utf8') : undefined

  // A file that already points into `.lore/`, from an earlier `lore init`, keeps the pointer it has.
  if (before === undefined) {
    await writeFile(agents, `# ${answers.name}\n\n${pointer}`)
  } else if (!before.includes('(.lore/INDEX.md)')) {
    await writeFile(agents, entryAbove(pointer, before))
  }

  const claudeBefore =
    answers.adopted && existsSync(claude) ? await readFile(claude, 'utf8') : undefined

  if (claudeBefore === undefined) {
    await writeFile(claude, '@AGENTS.md\n')
  } else if (!claudeBefore.split('\n').some((line) => line.trim() === '@AGENTS.md')) {
    await writeFile(claude, `@AGENTS.md\n\n${claudeBefore}`)
  }
}

// The pointer goes first, under the file's own title when it opens with one, and what the team wrote follows it.
export function entryAbove(pointer: string, before: string): string {
  const [first = '', ...rest] = before.split('\n')

  if (/^#\s/.test(first)) {
    return `${first}\n\n${pointer}\n${rest.join('\n').replace(/^\n+/, '')}`
  }

  return `${pointer}\n${before}`
}

// A project that grew: the parts of an area it now calls for and did not have arrive, a feature's or a library's as
// much as a whole area, and a part it had stays as the team left it. The index and the config follow; AGENTS.md and
// `.context/` are the team's, and are not touched. Returns the areas that gained a part.
export async function growContext(
  knowledge: Knowledge,
  root: string,
  answers: Answers,
): Promise<string[]> {
  const lore = join(root, '.lore')
  const areas = areasFor(answers)
  const arrived: string[] = []
  const written: string[] = []

  for (const area of areas) {
    const missing = partsOf(knowledge, area, answers).filter(
      (part) => !existsSync(join(lore, part)),
    )

    if (missing.length > 0) {
      await copyArea(sourcesOf(knowledge), lore, area, missing, answers)
      arrived.push(area)
      written.push(...missing)
    }
  }

  await writeIndex(knowledge, lore, areas, answers)
  await writeConfig(lore, answers)
  await updateSums(lore, [...written.flatMap((part) => filesUnder(lore, part)), 'INDEX.md'])

  return arrived
}

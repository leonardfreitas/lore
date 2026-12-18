import { parseArgs } from 'node:util'
import {
  type App,
  defaultApps,
  parseApp,
  parseTypeEntry,
  TYPES,
  type TypeEntry,
  typesOf,
  validateApps,
} from './apps.ts'
import type { Asker } from './asker.ts'
import type { AppType } from './compose.ts'
import type { Accounts, Answers } from './context.ts'
import {
  SIGN_IN_METHODS,
  type SignInMethod,
  SOCIAL_PROVIDERS,
  type SocialProvider,
} from './features.ts'
import { type Language, parseLanguages } from './languages.ts'
import { projectAt, targetProblem, validateProjectName } from './names.ts'
import { CliError } from './output.ts'

export type Flags = {
  name: string | undefined
  types: string | undefined
  apps: string[] | undefined
  alone: boolean
  monorepo: boolean
  multiTenant: boolean
  singleTenant: boolean
  multiLanguage: boolean
  singleLanguage: boolean
  languages: string | undefined
  mcp: boolean
  noMcp: boolean
  signIn: string | undefined
  email: boolean
  noEmail: boolean
  social: string | undefined
  noSocial: boolean
  // Absent from a caller that predates it, which answers what every project did: self.
  accounts?: string
}

// The answers `lore new` and `lore init` both take as flags.
export const ANSWER_OPTIONS = {
  types: { type: 'string' },
  app: { type: 'string', multiple: true },
  alone: { type: 'boolean', default: false },
  monorepo: { type: 'boolean', default: false },
  'multi-tenant': { type: 'boolean', default: false },
  'single-tenant': { type: 'boolean', default: false },
  'multi-language': { type: 'boolean', default: false },
  'single-language': { type: 'boolean', default: false },
  languages: { type: 'string' },
  mcp: { type: 'boolean', default: false },
  'no-mcp': { type: 'boolean', default: false },
  'sign-in': { type: 'string' },
  email: { type: 'boolean', default: false },
  'no-email': { type: 'boolean', default: false },
  social: { type: 'string' },
  'no-social': { type: 'boolean', default: false },
  accounts: { type: 'string' },
  json: { type: 'boolean', default: false },
} as const

type AnswerValues = ReturnType<typeof parseArgs<{ options: typeof ANSWER_OPTIONS }>>['values']

export function answerFlags(values: AnswerValues): Omit<Flags, 'name'> {
  return {
    types: values.types,
    apps: values.app,
    alone: values.alone,
    monorepo: values.monorepo,
    multiTenant: values['multi-tenant'],
    singleTenant: values['single-tenant'],
    multiLanguage: values['multi-language'],
    singleLanguage: values['single-language'],
    languages: values.languages,
    mcp: values.mcp,
    noMcp: values['no-mcp'],
    signIn: values['sign-in'],
    email: values.email,
    noEmail: values['no-email'],
    social: values.social,
    noSocial: values['no-social'],
    accounts: values.accounts,
  }
}

/**
 * `lore new`'s arguments as the CLI and the Desktop both pass them: the project's name, then its flags. What is left
 * over is the caller's to refuse.
 */
export function parseNewArgs(args: string[]): {
  flags: Flags
  install: boolean
  extra: string[]
  company: CompanyFlags
} {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      ...ANSWER_OPTIONS,
      'skip-install': { type: 'boolean', default: false },
      company: { type: 'string' },
      'no-company': { type: 'boolean', default: false },
      preset: { type: 'string' },
      'company-revision': { type: 'string' },
    },
  })
  const [name, ...extra] = positionals

  if (values.company !== undefined && values['no-company']) {
    throw new CliError('invalid_input', 'Choose --company or --no-company, not both.')
  }

  if (values.preset !== undefined && values['no-company']) {
    throw new CliError('invalid_input', "--preset is a company's; drop --no-company.")
  }

  if (values['company-revision'] !== undefined && values.company === undefined) {
    throw new CliError(
      'invalid_input',
      '--company-revision is a commit of the company --company names.',
    )
  }

  return {
    flags: { name, ...answerFlags(values) },
    install: !values['skip-install'],
    extra,
    company: {
      address: values.company,
      none: values['no-company'],
      preset: values.preset,
      revision: values['company-revision'],
    },
  }
}

/**
 * Which company `lore new` draws from: the one named, none, or, with neither, the default one. `revision` is a commit
 * of it in place of its latest, which `lore sync` asks of an older version to rebuild what a project was made from.
 */
export type CompanyFlags = { address?: string; none: boolean; preset?: string; revision?: string }

/**
 * A company's preset, as the flags it stands for. A flag given beside it wins: the preset answers only the questions
 * no flag answered, and what it leaves out is asked as if there were no preset.
 */
export function applyPreset(flags: Flags, preset: Record<string, unknown>, name: string): Flags {
  const wrong = (field: string, expected: string) =>
    new CliError('invalid_input', `The preset "${name}": ${field} must be ${expected}.`)
  const strings = (field: string): string[] | undefined => {
    const value = preset[field]

    if (value === undefined) return undefined
    if (!Array.isArray(value) || value.some((each) => typeof each !== 'string')) {
      throw wrong(field, 'a list of strings')
    }
    return value as string[]
  }
  const flag = (field: string): boolean | undefined => {
    const value = preset[field]

    if (value === undefined) return undefined
    if (typeof value !== 'boolean') throw wrong(field, 'true or false')
    return value
  }
  const unknown = Object.keys(preset).filter((field) => !PRESET_FIELDS.includes(field))

  if (unknown.length > 0) {
    throw new CliError(
      'invalid_input',
      `The preset "${name}" holds ${unknown.join(', ')}, which lore new does not answer. It may hold ${PRESET_FIELDS.join(', ')}.`,
    )
  }

  const merged = { ...flags }

  if (flags.types === undefined && (flags.apps ?? []).length === 0) {
    const apps = preset.apps

    if (apps !== undefined) {
      if (!Array.isArray(apps)) throw wrong('apps', 'a list of apps')
      const entries = (apps as App[]).map((app) => {
        if (typeof app?.name !== 'string' || typeof app?.type !== 'string') {
          throw wrong('apps', 'a list of { name, type, framework }')
        }
        const type = app.framework === undefined ? app.type : `${app.type}:${app.framework}`
        return {
          named: app.name !== app.type,
          token: app.name === app.type ? type : `${app.name}=${type}`,
        }
      })
      const types = entries.filter((entry) => !entry.named).map((entry) => entry.token)

      merged.types = types.length > 0 ? types.join(',') : undefined
      merged.apps = entries.filter((entry) => entry.named).map((entry) => entry.token)
    } else {
      merged.types = strings('types')?.join(',')
    }
  }

  const architecture = preset.architecture

  if (architecture !== undefined && architecture !== 'alone' && architecture !== 'monorepo') {
    throw wrong('architecture', 'alone or monorepo')
  }
  if (!flags.alone && !flags.monorepo && architecture !== undefined) {
    merged.alone = architecture === 'alone'
    merged.monorepo = architecture === 'monorepo'
  }

  const pairs: [
    boolean | undefined,
    'multiTenant' | 'multiLanguage' | 'mcp' | 'email',
    'singleTenant' | 'singleLanguage' | 'noMcp' | 'noEmail',
  ][] = [
    [flag('multiTenant'), 'multiTenant', 'singleTenant'],
    [flag('multiLanguage'), 'multiLanguage', 'singleLanguage'],
    [flag('mcp'), 'mcp', 'noMcp'],
    [flag('email'), 'email', 'noEmail'],
  ]

  for (const [value, yes, no] of pairs) {
    if (value !== undefined && !flags[yes] && !flags[no]) {
      merged[yes] = value
      merged[no] = !value
    }
  }

  const languages = strings('languages')
  if (flags.languages === undefined && languages !== undefined)
    merged.languages = languages.join(',')

  const signIn = strings('signIn')
  if (flags.signIn === undefined && signIn !== undefined) merged.signIn = signIn.join(',')

  const social = strings('social')
  if (flags.social === undefined && !flags.noSocial && social !== undefined) {
    merged.social = social.length > 0 ? social.join(',') : undefined
    merged.noSocial = social.length === 0
  }

  const accounts = preset.accounts
  if (accounts !== undefined && typeof accounts !== 'string')
    throw wrong('accounts', 'self or staff')
  if (flags.accounts === undefined && accounts !== undefined) merged.accounts = accounts

  return merged
}

// The fields of a project's `.lore/config.json` that answer a question of `lore new`.
const PRESET_FIELDS = [
  'types',
  'apps',
  'architecture',
  'multiTenant',
  'multiLanguage',
  'languages',
  'mcp',
  'signIn',
  'email',
  'social',
  'accounts',
]

function missing(flag: string): never {
  throw new CliError(
    'needs_input',
    `Missing ${flag}. Outside an interactive terminal every answer must come from a flag.`,
  )
}

// A type given twice is given once; `web` and `web:next` together are two answers to one question.
function parseTypes(value: string): TypeEntry[] {
  const entries = value
    .split(',')
    .map((type) => type.trim())
    .filter((type) => type !== '')
    .map((type) => parseTypeEntry(type, '--types'))

  if (entries.length === 0) {
    throw new CliError('invalid_input', `--types is empty. Choose from ${TYPES.join(', ')}.`)
  }

  const unique: TypeEntry[] = []

  for (const entry of entries) {
    const same = unique.find((each) => each.type === entry.type)

    if (same === undefined) {
      unique.push(entry)
    } else if (same.framework !== entry.framework) {
      throw new CliError(
        'invalid_input',
        `--types names ${entry.type} twice; a second ${entry.type} app is --app <name>=${entry.type}.`,
      )
    }
  }

  return unique
}

// A warning does not stop generation: it names a consequence the developer may have chosen on purpose.
export type Resolved = Answers & { apps: App[]; target: string; warnings: string[] }

function parseProviders(value: string): SocialProvider[] {
  const providers = value
    .split(',')
    .map((provider) => provider.trim())
    .filter((provider) => provider !== '')
  const unknown = providers.filter(
    (provider) => !SOCIAL_PROVIDERS.includes(provider as SocialProvider),
  )

  if (providers.length === 0 || unknown.length > 0) {
    throw new CliError(
      'invalid_input',
      `Unknown provider: ${unknown.join(', ') || '(none)'}. Choose from ${SOCIAL_PROVIDERS.join(', ')}, or pass --no-social.`,
    )
  }

  return [...new Set(providers)] as SocialProvider[]
}

// At least one: a project signed into only through a provider has no way back in for someone whose provider account
// is gone.
function parseSignIn(value: string): SignInMethod[] {
  const methods = value
    .split(',')
    .map((method) => method.trim())
    .filter((method) => method !== '')
  const unknown = methods.filter((method) => !SIGN_IN_METHODS.includes(method as SignInMethod))

  if (methods.length === 0 || unknown.length > 0) {
    throw new CliError(
      'invalid_input',
      `Unknown sign-in method: ${unknown.join(', ') || '(none)'}. Choose one or more of ${SIGN_IN_METHODS.join(', ')}.`,
    )
  }

  return [...new Set(methods)] as SignInMethod[]
}

export async function resolveAnswers(
  flags: Flags,
  asker: Asker | undefined,
  cwd: string = process.cwd(),
): Promise<Resolved> {
  if (flags.alone && flags.monorepo) {
    throw new CliError('invalid_input', 'Choose --alone or --monorepo, not both.')
  }

  refuseConflicts(flags)

  const input: string =
    flags.name ?? (asker === undefined ? missing('the project name') : await asker.name())
  const { name, target } = projectAt(input, cwd)
  const invalid = validateProjectName(name)

  if (invalid !== undefined) {
    const which = input === '.' ? ', taken from this directory' : ''
    throw new CliError('invalid_input', `Invalid project name "${name}"${which}. ${invalid}`)
  }

  // Before the other questions, so nobody answers them all for a directory that cannot take the project.
  const occupied = targetProblem(target)

  if (occupied !== undefined) {
    throw new CliError('target_not_empty', occupied)
  }

  const named = (flags.apps ?? []).map(parseApp)
  let entries: (AppType | TypeEntry)[]

  if (flags.types !== undefined) {
    entries = parseTypes(flags.types)
  } else if (named.length > 0) {
    entries = []
  } else if (asker !== undefined) {
    entries = await asker.types()
  } else {
    missing('--types')
  }

  // The types answered take their own names; an app named on purpose comes after them.
  let apps: App[] = [...defaultApps(entries), ...named]
  let architecture: Answers['architecture']

  if (named.length > 0 && flags.alone) {
    throw new CliError('invalid_input', '--app names an app inside a workspace; drop --alone.')
  }

  if (apps.length > 1 || named.length > 0) {
    if (flags.alone) {
      throw new CliError(
        'invalid_input',
        '--alone holds a single type; several types make a workspace.',
      )
    }
    architecture = 'monorepo'
  } else if (flags.alone || flags.monorepo) {
    architecture = flags.monorepo ? 'monorepo' : 'alone'
  } else if (asker !== undefined) {
    architecture = await asker.architecture()
  } else {
    missing('--alone or --monorepo')
  }

  // Renaming an app, or adding another web app, is for those who ask: offered once, after the types were asked
  // rather than passed, and answered no by default. With flags, --app says it.
  if (
    architecture === 'monorepo' &&
    flags.types === undefined &&
    named.length === 0 &&
    asker !== undefined
  ) {
    apps = await asker.apps(apps, name)
  }

  // A web app's framework is asked when its type was, and is Vite when a flag gave the type without one.
  const asksFramework = flags.types === undefined && named.length === 0 && asker !== undefined
  const framed: App[] = []

  for (const app of apps) {
    if (app.type === 'worker' && app.framework === undefined) {
      // One kind of worker so far: a Lambda unless it says otherwise.
      framed.push({ ...app, framework: 'lambda' })
    } else if (app.type !== 'web' || app.framework !== undefined) {
      framed.push(app)
    } else {
      framed.push({ ...app, framework: asksFramework ? await asker.framework(app.name) : 'vite' })
    }
  }

  apps = framed
  validateApps(apps, name)
  const types = typesOf(apps)

  // A worker reaches the project's data only through the API's internal routes, so it lives beside one.
  if (types.includes('worker') && !types.includes('api')) {
    throw new CliError(
      'invalid_input',
      'A worker needs api in --types: it calls the API, and holds no database of its own.',
    )
  }

  const conventions = await resolveConventions(types, flags, asker)

  return { name, types, apps, architecture, ...conventions, target }
}

// Two flags that answer one question both ways, refused before any question is asked.
function refuseConflicts(flags: ConventionFlags): void {
  if (flags.mcp && flags.noMcp) {
    throw new CliError('invalid_input', 'Choose --mcp or --no-mcp, not both.')
  }

  if (flags.email && flags.noEmail) {
    throw new CliError('invalid_input', 'Choose --email or --no-email, not both.')
  }

  if (flags.social !== undefined && flags.noSocial) {
    throw new CliError('invalid_input', 'Choose --social or --no-social, not both.')
  }

  if (flags.multiTenant && flags.singleTenant) {
    throw new CliError('invalid_input', 'Choose --multi-tenant or --single-tenant, not both.')
  }

  if (flags.multiLanguage && flags.singleLanguage) {
    throw new CliError('invalid_input', 'Choose --multi-language or --single-language, not both.')
  }
}

// What the project answers beyond its apps, which chooses the conventions `.lore/` ships: the same for a project
// `lore new` generates and for one `lore init` adopts.
export type Conventions = Pick<
  Answers,
  'multiTenant' | 'multiLanguage' | 'languages' | 'mcp' | 'signIn' | 'email' | 'social' | 'accounts'
> & { warnings: string[] }

export type ConventionFlags = Omit<Flags, 'name' | 'types' | 'apps' | 'alone' | 'monorepo'>

export async function resolveConventions(
  types: AppType[],
  flags: ConventionFlags,
  asker: Asker | undefined,
): Promise<Conventions> {
  refuseConflicts(flags)

  // Every type carries tenant-aware conventions, so the question is always asked.
  let multiTenant = false

  if (flags.multiTenant || flags.singleTenant) {
    multiTenant = flags.multiTenant
  } else if (asker !== undefined) {
    multiTenant = await asker.multiTenant()
  } else {
    missing('--multi-tenant or --single-tenant')
  }

  // Every project speaks at least one language, whatever its types: the API's mail and errors, each client's screens.
  // It speaks them from messages, or speaks one, written where it is shown.
  let multiLanguage: boolean

  if (flags.multiLanguage || flags.singleLanguage) {
    multiLanguage = flags.multiLanguage
  } else if (asker !== undefined) {
    multiLanguage = await asker.multiLanguage()
  } else {
    missing('--single-language or --multi-language')
  }

  let languages: Language[]

  if (flags.languages !== undefined) {
    languages = parseLanguages(flags.languages)
  } else if (asker !== undefined) {
    languages = multiLanguage ? await asker.languages() : [await asker.language()]
  } else {
    missing('--languages <list>')
  }

  if (!multiLanguage && languages.length > 1) {
    throw new CliError(
      'invalid_input',
      `--single-language speaks one language; --languages names ${languages.length}. Choose one, or --multi-language.`,
    )
  }

  // MCP authorizes through a sign-in and a consent page, which only a web app can serve.
  const mcpCapable = types.includes('api') && types.includes('web')
  let mcp = false

  if (!mcpCapable) {
    if (flags.mcp) {
      throw new CliError('invalid_input', '--mcp needs both api and web in --types.')
    }
  } else if (flags.mcp || flags.noMcp) {
    mcp = flags.mcp
  } else if (asker !== undefined) {
    mcp = await asker.mcp()
  } else {
    missing('--mcp or --no-mcp')
  }

  // Who opens the accounts: each person, by signing up or by a first code or provider, or the staff. Staff hand over
  // a temporary password, so their project signs in by password alone. Asked only in a terminal: a command without
  // the flag keeps what every project did before it.
  let accounts: Accounts = 'self'

  if (flags.accounts !== undefined) {
    if (!types.includes('api')) {
      throw new CliError('invalid_input', '--accounts needs api in --types.')
    }
    if (flags.accounts !== 'self' && flags.accounts !== 'staff') {
      throw new CliError(
        'invalid_input',
        `--accounts takes self or staff; got "${flags.accounts}".`,
      )
    }
    accounts = flags.accounts
  } else if (asker?.accounts !== undefined && types.includes('api')) {
    accounts = await asker.accounts()
  }

  const staff = accounts === 'staff'

  if (staff && flags.signIn !== undefined && parseSignIn(flags.signIn).join() !== 'password') {
    throw new CliError(
      'invalid_input',
      '--accounts staff signs in by password alone: a code or a provider would open accounts by itself.',
    )
  }

  if (staff && flags.social !== undefined) {
    throw new CliError(
      'invalid_input',
      '--accounts staff has no social sign-in: a provider would open accounts by itself.',
    )
  }

  // How a person signs in is the API's to offer; a project without one keeps the clients' password screens.
  let signIn: SignInMethod[] = ['password']

  if (staff) {
    signIn = ['password']
  } else if (!types.includes('api')) {
    if (flags.signIn !== undefined) {
      throw new CliError('invalid_input', '--sign-in needs api in --types.')
    }
  } else if (flags.signIn !== undefined) {
    signIn = parseSignIn(flags.signIn)
  } else if (asker !== undefined) {
    signIn = await asker.signIn()
  } else {
    missing('--sign-in <methods>')
  }

  // Verification and password reset are the API's, and only a password account has them.
  let email = false

  if (!types.includes('api')) {
    if (flags.email) {
      throw new CliError('invalid_input', '--email needs api in --types.')
    }
  } else if (!signIn.includes('password')) {
    if (flags.email) {
      throw new CliError(
        'invalid_input',
        '--email confirms addresses and resets passwords; it needs password in --sign-in.',
      )
    }
  } else if (flags.email || flags.noEmail) {
    email = flags.email
  } else if (asker !== undefined) {
    email = await asker.email()
  } else {
    missing('--email or --no-email')
  }

  // A provider sends the user back to a screen, so social sign-in needs a client beside the API.
  const socialCapable = types.includes('api') && (types.includes('web') || types.includes('mobile'))
  let social: SocialProvider[] = []

  if (staff) {
    social = []
  } else if (!socialCapable) {
    if (flags.social !== undefined) {
      throw new CliError('invalid_input', '--social needs api, and web or mobile, in --types.')
    }
  } else if (flags.social !== undefined) {
    social = parseProviders(flags.social)
  } else if (flags.noSocial) {
    social = []
  } else if (asker !== undefined) {
    social = await asker.social()
  } else {
    missing('--social <providers> or --no-social')
  }

  const warnings: string[] = []

  if (types.includes('mobile') && social.includes('google') && !social.includes('apple')) {
    warnings.push(
      'The App Store asks an app offering Google sign-in to offer an equivalent privacy-preserving login too ' +
        '(App Review Guideline 4.8); Sign in with Apple is one. Add apple to --social before publishing on iOS.',
    )
  }

  if (types.includes('mobile') && !signIn.includes('password')) {
    warnings.push(
      'App Review and Google Play review sign in to the app, and cannot read the inbox or phone a code goes to. ' +
        'Before submitting, set REVIEW_SIGN_IN on the API to an address you hold and a code: .lore/features/auth/api/auth.md.',
    )
  }

  if (signIn.includes('phone-code')) {
    warnings.push(
      'Sign-in by phone texts its codes to the log until the TextMessages port gets a provider, and only to the ' +
        'countries in SMS_COUNTRIES, US until you change it. Set both before going live: .lore/features/phone/api/.',
    )
  }

  if (social.length > 0 && signIn.includes('password') && !email) {
    warnings.push(
      'Without --email no password account is ever confirmed, so the first sign-in with a provider for an existing ' +
        "account's email removes its password: the owner keeps the account through the provider. --email avoids it.",
    )
  }

  return { multiTenant, multiLanguage, languages, mcp, signIn, email, social, accounts, warnings }
}

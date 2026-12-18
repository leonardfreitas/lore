import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Folder,
  Globe,
  KeyRound,
  LockKeyhole,
  type LucideIcon,
  Mail,
  MessageSquareText,
  Plus,
  Server,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import type {
  Accounts,
  App,
  AppType,
  CompanyChoice,
  Detected,
  Preset,
  Project,
  ProjectConfig,
  ProjectLanguage,
  SignInMethod,
  SocialProvider,
  WebFramework,
} from '../../shared/ipc.ts'
import { LOCALES } from '../../shared/locales.ts'
import { typesOf } from '../../shared/parts.ts'
import {
  allowsAlone,
  asksAccounts,
  asksEmail,
  asksMcp,
  asksSignIn,
  asksSocial,
  asksTenancy,
  defaultApps,
  PROJECT_LANGUAGES,
  REPEATABLE,
  SIGN_IN_METHODS,
  SOCIAL_PROVIDERS,
  WEB_FRAMEWORKS,
  waysIn,
} from '../../shared/questions.ts'
import { AdoptionPrompt } from '../components/prompt-card.tsx'
import {
  Button,
  cx,
  INPUT,
  Label,
  LogBlock,
  Notice,
  PageHeader,
  ProgressBar,
  Section,
  Tag,
  TerminalToggle,
  useOutputPanel,
} from '../components/ui.tsx'
import { useLocale, useT } from '../i18n/i18n.tsx'
import { refreshProjects } from '../use-projects.ts'

const METHOD_ICONS: Record<SignInMethod, LucideIcon> = {
  password: LockKeyhole,
  'email-code': Mail,
  'phone-code': MessageSquareText,
}

const TYPES: { value: AppType; icon: LucideIcon }[] = [
  { value: 'api', icon: Server },
  { value: 'web', icon: Globe },
  { value: 'mobile', icon: Smartphone },
]

const ICON = Object.fromEntries(TYPES.map((type) => [type.value, type.icon])) as Record<
  AppType,
  LucideIcon
>

/** Another web app, added in the advanced options; the id keeps its row while its name is typed. */
type Extra = App & { id: number }

/**
 * Every app the project will have, by name: the types chosen, each renamed or not, then each one added. The names
 * are judged by `lore new`, which answers `invalid_app` for one it refuses.
 */
function AppNames({
  apps,
  extras,
  onRename,
  onAdd,
  onRemove,
  onFramework,
  problem,
  hint,
}: {
  apps: App[]
  extras: Extra[]
  onRename: (index: number, name: string) => void
  onAdd: (type: AppType) => void
  onRemove: (id: number) => void
  onFramework: (id: number, framework: WebFramework) => void
  problem?: string
  hint?: string
}) {
  const t = useT()
  const firstExtra = apps.length - extras.length

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{hint ?? t.newProject.advancedHint}</p>
      <ul className="space-y-2">
        {apps.map((app, index) => {
          const Icon = ICON[app.type]
          const extra = index >= firstExtra ? extras[index - firstExtra] : undefined

          return (
            <li key={extra?.id ?? app.type} className="flex items-center gap-3">
              <Icon className="size-4 shrink-0 text-arcane" />
              <span className="w-14 shrink-0">
                <Tag>{app.type}</Tag>
              </span>
              <input
                aria-label={t.newProject.appName(app.type)}
                value={app.name}
                onChange={(event) => onRename(index, event.target.value)}
                placeholder="backoffice"
                className={`${INPUT} max-w-64 font-mono`}
              />
              {extra?.framework !== undefined && (
                <select
                  aria-label={t.newProject.framework}
                  value={extra.framework}
                  onChange={(event) => onFramework(extra.id, event.target.value as WebFramework)}
                  className={`${INPUT} w-40`}
                >
                  {WEB_FRAMEWORKS.map((framework) => (
                    <option key={framework} value={framework}>
                      {t.newProject.frameworks[framework].label}
                    </option>
                  ))}
                </select>
              )}
              {extra !== undefined && (
                <Button
                  variant="danger"
                  size="sm"
                  aria-label={t.newProject.removeApp}
                  onClick={() => onRemove(extra.id)}
                >
                  <X />
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <div className="flex gap-2">
        {REPEATABLE.map((type) => (
          <Button key={type} size="sm" onClick={() => onAdd(type)}>
            <Plus />
            {t.newProject.addApp(type)}
          </Button>
        ))}
      </div>
      {problem !== undefined && <p className="text-xs text-destructive">{problem}</p>}
    </div>
  )
}

/** Two or three choices side by side, one of them chosen: a radio group dressed as a control. */
function Segmented<T extends string | boolean>({
  name,
  value,
  options,
  onChange,
}: {
  name: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="inline-flex rounded-md border border-rule bg-panel p-0.5">
      {options.map((option) => (
        <label
          key={option.label}
          className={cx(
            'cursor-pointer rounded-sm px-3 py-1 text-sm transition-colors',
            value === option.value
              ? 'bg-arcane text-night'
              : 'text-parchment/75 hover:text-parchment',
            option.disabled === true && 'pointer-events-none opacity-35',
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <Label>{label}</Label>
      {children}
      {hint !== undefined && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A yes-or-no question about a feature, as a card that is ticked. */
function Toggle({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: LucideIcon
  title: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-md border bg-panel p-4 transition-colors',
        checked ? 'border-gold bg-gold/[0.06]' : 'border-rule hover:border-gold',
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1"
      />
      <span>
        <span className="flex items-center gap-1.5 font-display font-semibold text-gold">
          <Icon className="size-3.5 text-gold" />
          {title}
        </span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
    </label>
  )
}

/** The folder being adopted and the apps found in it, with the CLI's warning beside an app off the stack. */
function Found({ adopt }: { adopt: Adopting }) {
  const t = useT()
  const { apps } = adopt.detected

  return (
    <Section title={t.adopt.found}>
      <p className="mb-3 truncate font-mono text-xs text-muted-foreground">{adopt.path}</p>
      {apps.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.adopt.foundNone}</p>
      ) : (
        <>
          <ul className="divide-y divide-rule rounded-md border border-rule bg-panel">
            {apps.map((app) => {
              const Icon = ICON[app.type]

              return (
                <li key={app.path} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <Icon className="size-4 shrink-0 text-arcane" />
                  <span className="font-mono text-parchment">{app.name}</span>
                  <Tag>{app.type}</Tag>
                  <span className="text-muted-foreground">{app.stack}</span>
                  <span className="ml-auto truncate font-mono text-xs text-muted-foreground">
                    {app.path}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">{t.adopt.foundHint}</p>
        </>
      )}
      {adopt.detected.warnings.length > 0 && (
        <div className="mt-4 space-y-2">
          {adopt.detected.warnings.map((warning) => (
            <Notice key={warning} tone="warning" icon={<AlertTriangle className="text-warning" />}>
              {warning}
            </Notice>
          ))}
        </div>
      )}
    </Section>
  )
}

/**
 * The company a new project follows, as `lore new` finds it: the default one, at the commit fetched now. A preset of
 * its fills the form; following none, the project follows Lore's rules alone, as `lore new --no-company`.
 */
function Company({
  company,
  following,
  onFollow,
  preset,
  onPreset,
  left,
}: {
  company: CompanyChoice | undefined
  following: boolean
  onFollow: (on: boolean) => void
  preset: string
  onPreset: (name: string) => void
  left: string[]
}) {
  const t = useT()

  if (company === undefined) {
    return (
      <Section title={t.newProject.company}>
        <p className="text-sm text-muted-foreground">{t.newProject.companyFetching}</p>
      </Section>
    )
  }

  if (company.state === 'none') return null

  return (
    <Section title={t.newProject.company}>
      <div className="flex flex-wrap gap-x-10 gap-y-6">
        <Field
          label={t.newProject.companyFollow}
          hint={following ? t.newProject.companyHint : t.newProject.companyNoneHint}
        >
          <Segmented
            name="company"
            value={following}
            onChange={onFollow}
            options={[
              {
                value: true,
                label: company.state === 'ready' ? company.name : t.newProject.companyDefault,
              },
              { value: false, label: t.newProject.companyNone },
            ]}
          />
        </Field>

        {following && company.state === 'ready' && company.presets.length > 0 && (
          <Field label={t.newProject.preset} hint={t.newProject.presetHint}>
            <select
              aria-label={t.newProject.preset}
              value={preset}
              onChange={(event) => onPreset(event.target.value)}
              className={`${INPUT} w-56`}
            >
              <option value="">{t.newProject.presetNone}</option>
              {company.presets.map((one) => (
                <option key={one.name} value={one.name}>
                  {one.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      {following && company.state === 'ready' && (
        <p className="mt-4 truncate font-mono text-xs text-muted-foreground">
          {company.address} · {company.revision.slice(0, 7)}
        </p>
      )}

      <div className="mt-4 space-y-2 empty:hidden">
        {following && company.state === 'failed' && (
          <Notice tone="error" icon={<AlertTriangle />}>
            {company.message}
          </Notice>
        )}
        {following &&
          company.state === 'ready' &&
          company.warnings.map((warning) => (
            <Notice key={warning} tone="warning" icon={<AlertTriangle className="text-warning" />}>
              {warning}
            </Notice>
          ))}
        {following && left.length > 0 && (
          <Notice tone="warning" icon={<AlertTriangle className="text-warning" />}>
            {t.newProject.presetLeft(left.join(', '))}
          </Notice>
        )}
      </div>
    </Section>
  )
}

/** A project to adopt: its folder, and what `lore init --detect` found in it. */
export type Adopting = { path: string; detected: Detected }

/** Every answer the form holds, as one value: what it starts from, and what a preset sets. */
type Answers = {
  types: AppType[]
  framework: WebFramework
  advanced: boolean
  names: Partial<Record<AppType, string>>
  extras: Extra[]
  architecture: ProjectConfig['architecture']
  multiTenant: boolean
  multiLanguage: boolean
  base: ProjectLanguage
  otherLanguages: ProjectLanguage[]
  mcp: boolean
  signIn: SignInMethod[]
  accounts: Accounts
  email: boolean
  social: SocialProvider[]
}

/**
 * The CLI's first offers: an api and a web app, a workspace, one language, a password. The base is the Desktop's own
 * language, which is whose words its user reads.
 */
function defaultAnswers(base: ProjectLanguage): Answers {
  return {
    types: ['api', 'web'],
    framework: 'vite',
    advanced: false,
    names: {},
    extras: [],
    architecture: 'monorepo',
    multiTenant: false,
    multiLanguage: false,
    base,
    otherLanguages: [],
    mcp: false,
    signIn: ['password'],
    accounts: 'self',
    email: false,
    social: [],
  }
}

/**
 * Apps as the form holds them. Each type once, in the form's order, named as the first app of it; a further web app
 * is one added below.
 */
function appAnswers(found: App[]) {
  const types = TYPES.map((type) => type.value).filter((type) =>
    found.some((app) => app.type === type),
  )
  const firsts = types.map((type) => found.find((app) => app.type === type) as App)
  const extras: Extra[] = found
    .filter((app) => app.type === 'web' && !firsts.includes(app))
    .map((app, index) => ({ id: index + 1, name: app.name, type: 'web', framework: app.framework }))

  return {
    types,
    framework: (firsts.find((app) => app.type === 'web')?.framework ?? 'vite') as WebFramework,
    names: Object.fromEntries(firsts.map((app) => [app.type, app.name])),
    extras,
    advanced: extras.length > 0 || firsts.some((app) => app.name !== app.type),
  }
}

/**
 * A company's preset as the form's answers: what it leaves out is the CLI's first offer, as `lore new` would ask it.
 * The apps the form cannot make, a worker, are named apart: `lore add` adds them to the project made.
 */
function presetAnswers(values: Preset['values'], base: ProjectLanguage) {
  const answers = defaultAnswers(base)
  // A type may carry its framework, as `--types web:next` does.
  const apps =
    values.apps ??
    (values.types as string[] | undefined)?.map((token): App => {
      const [type, framework] = token.split(':') as [AppType, App['framework']]
      return framework === undefined ? { name: type, type } : { name: type, type, framework }
    })
  const formed = (apps ?? []).filter((app) => TYPES.some((type) => type.value === app.type))
  const languages = values.languages ?? []

  return {
    answers: {
      ...answers,
      ...(apps === undefined ? {} : appAnswers(formed)),
      architecture: values.architecture ?? answers.architecture,
      multiTenant: values.multiTenant ?? answers.multiTenant,
      multiLanguage: values.multiLanguage ?? answers.multiLanguage,
      base: languages[0] ?? answers.base,
      otherLanguages: languages.slice(1),
      mcp: values.mcp ?? answers.mcp,
      signIn: values.signIn ?? answers.signIn,
      accounts: values.accounts ?? answers.accounts,
      email: values.email ?? answers.email,
      social: values.social ?? answers.social,
    },
    left: (apps ?? []).filter((app) => !formed.includes(app)).map((app) => app.name),
  }
}

/**
 * Every question the CLI asks, as a form. The name is judged by `lore new`, and its answer is shown beside the
 * field. Which questions apply to the chosen types follows the CLI (`src/shared/questions.ts`), so the form only
 * shows what the CLI would ask, and never sends a combination it refuses.
 *
 * Adopting, the same questions go to `lore init` for a folder that exists: there is no name or folder to choose,
 * and the apps start as what was found there.
 */
export function NewProject({ adopt }: { adopt?: Adopting } = {}) {
  const navigate = useNavigate()
  const t = useT()
  const { locale } = useLocale()
  const [initial] = useState((): Answers => {
    const answers = defaultAnswers(LOCALES.find((one) => one.code === locale)?.tag ?? 'en')

    return adopt === undefined
      ? answers
      : {
          ...answers,
          ...appAnswers(adopt.detected.apps),
          architecture: adopt.detected.architecture,
        }
  })
  const [parent, setParent] = useState<string>()
  const [name, setName] = useState('')
  const [types, setTypes] = useState(initial.types)
  // The framework of the web app the types give; another web app added below chooses its own.
  const [framework, setFramework] = useState(initial.framework)
  // The advanced options: closed, every app is named after its type, as the CLI names it by default.
  const [advanced, setAdvanced] = useState(initial.advanced)
  const [names, setNames] = useState(initial.names)
  const [extras, setExtras] = useState(initial.extras)
  const nextExtra = useRef(initial.extras.length)
  const [architecture, setArchitecture] = useState(initial.architecture)
  const [multiTenant, setMultiTenant] = useState(initial.multiTenant)
  const [multiLanguage, setMultiLanguage] = useState(initial.multiLanguage)
  const [base, setBase] = useState(initial.base)
  const [otherLanguages, setOtherLanguages] = useState(initial.otherLanguages)
  const [mcp, setMcp] = useState(initial.mcp)
  const [signIn, setSignIn] = useState(initial.signIn)
  const [accounts, setAccounts] = useState(initial.accounts)
  const [email, setEmail] = useState(initial.email)
  const [social, setSocial] = useState(initial.social)
  // The company a new project follows, as `lore new` finds it; undefined while it is fetched, and never adopting.
  const [company, setCompany] = useState<CompanyChoice>()
  const [following, setFollowing] = useState(true)
  const [preset, setPreset] = useState('')
  // The apps of the preset the form cannot make.
  const [left, setLeft] = useState<string[]>([])
  // A project the CLI created with warnings: they are read here before going on, since the list would hide them.
  const [created, setCreated] = useState<{ project: Project; warnings: string[] }>()
  // An adopted project: its warnings and the prompt are read here before going on.
  const [adopted, setAdopted] = useState<{ project: Project; warnings: string[]; prompt: string }>()
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<{ code: string; message: string }>()
  const [log, setLog] = useState('')
  const logEnd = useRef<HTMLDivElement>(null)

  useEffect(() => window.lore.projects.onCreateLog((chunk) => setLog((all) => all + chunk)), [])
  useEffect(() => {
    if (adopt === undefined) void window.lore.projects.company().then(setCompany)
  }, [adopt])
  // A creation that failed with output to read; a refused name or folder has none, and is shown beside its field.
  const failed = error !== undefined && log !== ''
  const [logOpen, toggleLog] = useOutputPanel(failed)
  // biome-ignore lint/correctness/useExhaustiveDependencies: the log growing, or being opened, is what scrolls it.
  useEffect(() => logEnd.current?.scrollIntoView({ block: 'end' }), [log, logOpen])

  const named: App[] = [
    ...defaultApps(types, framework).map((app) => ({ ...app, name: names[app.type] ?? app.type })),
    ...extras.map(({ id: _, ...app }) => app),
  ]
  // Several apps always make a workspace, whatever was picked while there was one. Names are a workspace's, so
  // alone, every app keeps its type's.
  const alonePossible = allowsAlone(advanced ? named : defaultApps(types, framework))
  const shape = alonePossible ? architecture : 'monorepo'
  const apps = advanced && shape === 'monorepo' ? named : defaultApps(types, framework)
  const chosen = typesOf(apps)
  const unnamed = apps.some((app) => app.name.trim() === '')
  // The CLI refuses an API nobody can sign in to.
  const noWayIn = asksSignIn(chosen, accounts) && signIn.length === 0
  const ways = waysIn(chosen, accounts, signIn)

  const rename = (index: number, name: string) => {
    const type = types[index]

    if (type !== undefined) {
      setNames((current) => ({ ...current, [type]: name }))
      return
    }

    const id = extras[index - types.length]?.id
    setExtras((current) => current.map((extra) => (extra.id === id ? { ...extra, name } : extra)))
  }

  const addExtra = (type: AppType) => {
    nextExtra.current += 1
    setExtras((current) => [
      ...current,
      { id: nextExtra.current, name: '', type, ...(type === 'web' ? { framework: 'vite' } : {}) },
    ])
  }

  const frameworkOf = (id: number, framework: WebFramework) => {
    setExtras((current) =>
      current.map((extra) => (extra.id === id ? { ...extra, framework } : extra)),
    )
  }

  const ready = company?.state === 'ready' ? company : undefined
  // A company that failed is followed until "no company" is chosen, as `lore new` fails until `--no-company`.
  const blocked =
    adopt === undefined && following && company?.state !== 'none' && ready === undefined

  const answer = (answers: Answers) => {
    setTypes(answers.types)
    setFramework(answers.framework)
    setAdvanced(answers.advanced)
    setNames(answers.names)
    setExtras(answers.extras)
    nextExtra.current = answers.extras.length
    setArchitecture(answers.architecture)
    setMultiTenant(answers.multiTenant)
    setMultiLanguage(answers.multiLanguage)
    setBase(answers.base)
    setOtherLanguages(answers.otherLanguages)
    setMcp(answers.mcp)
    setSignIn(answers.signIn)
    setAccounts(answers.accounts)
    setEmail(answers.email)
    setSocial(answers.social)
  }

  // A preset sets every answer, what it leaves out back to the CLI's first offer; none is that offer itself.
  const choosePreset = (chosen: string) => {
    const values = ready?.presets.find((one) => one.name === chosen)?.values ?? {}
    const { answers, left } = presetAnswers(values, initial.base)

    setPreset(chosen)
    setLeft(left)
    answer(answers)
  }

  const follow = (on: boolean) => {
    setFollowing(on)
    if (!on && preset !== '') choosePreset('')
  }

  const toggle = (value: AppType) => {
    setTypes((current) =>
      current.includes(value) ? current.filter((one) => one !== value) : [...current, value],
    )
  }

  // The base is never among the others: choosing one as the base takes it out of them.
  const chooseBase = (language: ProjectLanguage) => {
    setBase(language)
    setOtherLanguages((current) => current.filter((one) => one !== language))
  }

  const toggleLanguage = (language: ProjectLanguage, on: boolean) => {
    setOtherLanguages((current) =>
      on ? [...current, language] : current.filter((one) => one !== language),
    )
  }

  const toggleMethod = (method: SignInMethod, on: boolean) => {
    setSignIn((current) => (on ? [...current, method] : current.filter((one) => one !== method)))
  }

  const toggleProvider = (provider: SocialProvider, on: boolean) => {
    setSocial((current) =>
      on ? [...current, provider] : current.filter((one) => one !== provider),
    )
  }

  const answers = () => ({
    apps: apps.map((app) => ({ ...app, name: app.name.trim() })),
    architecture: shape,
    multiTenant: asksTenancy(chosen) && multiTenant,
    multiLanguage,
    // In the CLI's order after the base, which is how the project lists them.
    languages: multiLanguage
      ? [
          base,
          ...PROJECT_LANGUAGES.map((one) => one.tag).filter((tag) => otherLanguages.includes(tag)),
        ]
      : [base],
    mcp: asksMcp(chosen) && mcp,
    accounts: asksAccounts(chosen) ? accounts : 'self',
    signIn: ways,
    email: asksEmail(chosen, ways) && email,
    social: asksSocial(chosen, accounts) ? social : [],
  })

  const install = async () => {
    if (adopt === undefined || apps.length === 0 || unnamed || noWayIn) return

    setCreating(true)
    setError(undefined)

    const result = await window.lore.projects.adopt({ path: adopt.path, ...answers() })

    setCreating(false)

    if (!result.ok) {
      setError({ code: result.code, message: result.message })
      return
    }

    await refreshProjects()
    setAdopted({ project: result.project, warnings: result.warnings, prompt: result.prompt })
  }

  const create = async () => {
    if (adopt !== undefined) return install()
    if (parent === undefined || name === '' || apps.length === 0 || unnamed || noWayIn || blocked)
      return

    setCreating(true)
    setError(undefined)
    setLog('')

    const result = await window.lore.projects.create({
      parent,
      name,
      ...answers(),
      ...(following && ready !== undefined
        ? { company: { address: ready.address, revision: ready.revision } }
        : {}),
    })

    setCreating(false)

    if (result.ok) {
      await refreshProjects()
      if (result.warnings.length > 0) {
        setCreated({ project: result.project, warnings: result.warnings })
        return
      }
      navigate({ to: '/' })
      return
    }

    setError({ code: result.code, message: result.message })
  }

  const fieldError = (code: string) => (error?.code === code ? error.message : undefined)

  return (
    <main className="mx-auto max-w-3xl px-10 pb-16">
      <PageHeader
        eyebrow={adopt === undefined ? 'lore new' : 'lore init'}
        title={adopt === undefined ? t.nav.newProject : t.adopt.title}
        description={adopt === undefined ? t.newProject.description : t.adopt.description}
      />

      <fieldset
        disabled={creating || created !== undefined || adopted !== undefined}
        className="min-w-0 space-y-10"
      >
        {adopt !== undefined && <Found adopt={adopt} />}

        {adopt === undefined && company?.state !== 'none' && (
          <Company
            company={company}
            following={following}
            onFollow={follow}
            preset={preset}
            onPreset={choosePreset}
            left={left}
          />
        )}

        {adopt === undefined && (
          <Section title={t.newProject.where}>
            <div className="grid grid-cols-[1fr_1.2fr] gap-5">
              <Field
                label={t.newProject.name}
                hint={fieldError('invalid_input') === undefined && t.newProject.nameHint}
              >
                <input
                  id="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="my-app"
                  className={`${INPUT} font-mono`}
                />
                {/* The rule lives in the CLI; this is its answer, not a second copy of it. */}
                {fieldError('invalid_input') !== undefined && (
                  <p className="mt-1.5 text-xs text-destructive">{fieldError('invalid_input')}</p>
                )}
              </Field>

              <Field label={t.newProject.folder}>
                <button
                  type="button"
                  onClick={async () => setParent(await window.lore.projects.chooseParent())}
                  className={`${INPUT} flex items-center gap-2 text-left hover:border-gold`}
                >
                  <Folder className="size-4 shrink-0 text-muted-foreground" />
                  <span
                    className={cx(
                      'truncate font-mono text-xs',
                      parent === undefined && 'text-muted-foreground',
                    )}
                  >
                    {parent === undefined ? t.newProject.chooseFolder : `${parent}/${name || '…'}`}
                  </span>
                </button>
                {fieldError('target_not_empty') !== undefined && (
                  <p className="mt-1.5 text-xs text-destructive">
                    {fieldError('target_not_empty')}
                  </p>
                )}
              </Field>
            </div>
          </Section>
        )}

        <Section title={t.newProject.what}>
          <div className="grid grid-cols-2 gap-3">
            {TYPES.map((type) => {
              const chosen = types.includes(type.value)
              const Icon = type.icon

              return (
                <label
                  key={type.value}
                  className={cx(
                    'relative flex cursor-pointer items-start gap-3 rounded-md border bg-panel p-4 transition-colors',
                    chosen
                      ? 'border-arcane shadow-[inset_0_0_0_1px_var(--arcane)]'
                      : 'border-rule hover:border-gold',
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={chosen}
                    onChange={() => toggle(type.value)}
                  />
                  <span
                    className={cx(
                      'flex size-8 shrink-0 items-center justify-center rounded-md border',
                      chosen
                        ? 'border-arcane bg-arcane text-night'
                        : 'border-rule bg-night text-arcane',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display font-semibold text-gold">{type.value}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t.newProject.types[type.value]}
                    </span>
                  </span>
                  {chosen && <Check className="absolute right-3 top-3 size-4 text-gold" />}
                </label>
              )
            })}
          </div>

          {types.includes('web') && (
            <div className="mt-6">
              <Field label={t.newProject.framework} hint={t.newProject.frameworkHint}>
                <div className="grid grid-cols-3 gap-3">
                  {WEB_FRAMEWORKS.map((each) => (
                    <label
                      key={each}
                      className={cx(
                        'relative flex cursor-pointer flex-col gap-1 rounded-md border bg-panel p-3 transition-colors',
                        framework === each
                          ? 'border-arcane shadow-[inset_0_0_0_1px_var(--arcane)]'
                          : 'border-rule hover:border-gold',
                      )}
                    >
                      <input
                        type="radio"
                        name="framework"
                        className="sr-only"
                        checked={framework === each}
                        onChange={() => setFramework(each)}
                      />
                      <span className="font-display font-semibold text-gold">
                        {t.newProject.frameworks[each].label}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t.newProject.frameworks[each].hint}
                      </span>
                      {framework === each && (
                        <Check className="absolute right-3 top-3 size-4 text-gold" />
                      )}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </Section>

        <Section title={t.newProject.shaped}>
          {adopt !== undefined && (
            <p className="-mt-2 mb-5 text-sm text-muted-foreground">{t.adopt.conventions}</p>
          )}
          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <Field
              label={t.newProject.shape}
              hint={alonePossible ? undefined : t.newProject.severalTypes}
            >
              <Segmented
                name="architecture"
                value={shape}
                onChange={setArchitecture}
                options={[
                  { value: 'alone', label: 'alone', disabled: !alonePossible },
                  { value: 'monorepo', label: 'monorepo' },
                ]}
              />
            </Field>

            {asksTenancy(chosen) && (
              <Field label={t.newProject.tenancy}>
                <Segmented
                  name="tenancy"
                  value={multiTenant}
                  onChange={setMultiTenant}
                  options={[
                    { value: false, label: 'single-tenant' },
                    { value: true, label: 'multi-tenant' },
                  ]}
                />
              </Field>
            )}

            <Field label={t.newProject.languages}>
              <Segmented
                name="languages"
                value={multiLanguage}
                onChange={setMultiLanguage}
                options={[
                  { value: false, label: 'single-language' },
                  { value: true, label: 'multi-language' },
                ]}
              />
            </Field>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{t.newProject.languagesHint}</p>

          <div className="mt-6 flex flex-wrap gap-x-10 gap-y-6">
            <Field
              label={multiLanguage ? t.newProject.baseLanguage : t.newProject.language}
              hint={multiLanguage ? t.newProject.baseLanguageHint : undefined}
            >
              <select
                value={base}
                onChange={(event) => chooseBase(event.target.value as ProjectLanguage)}
                className={`${INPUT} w-64`}
              >
                {PROJECT_LANGUAGES.map((language) => (
                  <option key={language.tag} value={language.tag}>
                    {language.name}
                  </option>
                ))}
              </select>
            </Field>

            {multiLanguage && (
              <Field label={t.newProject.otherLanguages} hint={t.newProject.otherLanguagesHint}>
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1.5">
                  {PROJECT_LANGUAGES.filter((language) => language.tag !== base).map((language) => (
                    <label key={language.tag} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={otherLanguages.includes(language.tag)}
                        onChange={(event) => toggleLanguage(language.tag, event.target.checked)}
                      />
                      {language.name}
                    </label>
                  ))}
                </div>
              </Field>
            )}
          </div>

          {asksAccounts(chosen) && (
            <div className="mt-6">
              <Field label={t.newProject.accountsTitle} hint={t.newProject.accounts[accounts]}>
                <Segmented
                  name="accounts"
                  value={accounts}
                  onChange={setAccounts}
                  options={[
                    { value: 'self', label: t.newProject.accountsSelf },
                    { value: 'staff', label: t.newProject.accountsStaff },
                  ]}
                />
              </Field>
            </div>
          )}

          {asksSignIn(chosen, accounts) && (
            <div className="mt-6">
              <Field label={t.newProject.signInTitle} hint={t.newProject.signIn}>
                <div className="grid grid-cols-3 gap-3">
                  {SIGN_IN_METHODS.map((method) => {
                    const Icon = METHOD_ICONS[method]

                    return (
                      <label
                        key={method}
                        className={cx(
                          'flex cursor-pointer items-start gap-2 rounded-md border bg-panel px-3 py-2 text-sm transition-colors',
                          signIn.includes(method)
                            ? 'border-gold bg-gold/[0.06]'
                            : 'border-rule hover:border-gold',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={signIn.includes(method)}
                          onChange={(event) => toggleMethod(method, event.target.checked)}
                        />
                        <span>
                          <span className="flex items-center gap-1.5">
                            <Icon className="size-3.5 text-gold" />
                            {t.newProject.methods[method].label}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {t.newProject.methods[method].hint}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
                {noWayIn && (
                  <p className="mt-1.5 text-xs text-destructive">{t.newProject.signInNone}</p>
                )}
              </Field>
            </div>
          )}

          {(asksMcp(chosen) || asksEmail(chosen, ways)) && (
            <div className="mt-6 space-y-3">
              {asksMcp(chosen) && (
                <Toggle
                  icon={Sparkles}
                  title="MCP"
                  description={t.newProject.mcp}
                  checked={mcp}
                  onChange={setMcp}
                />
              )}
              {asksEmail(chosen, ways) && (
                <Toggle
                  icon={Mail}
                  title={t.newProject.emailTitle}
                  description={t.newProject.email}
                  checked={email}
                  onChange={setEmail}
                />
              )}
            </div>
          )}

          {asksSocial(chosen, accounts) && (
            <div className="mt-6">
              <Field label={t.newProject.socialTitle} hint={t.newProject.social}>
                <div className="flex flex-wrap gap-3">
                  {SOCIAL_PROVIDERS.map((provider) => (
                    <label
                      key={provider}
                      className={cx(
                        'flex cursor-pointer items-center gap-2 rounded-md border bg-panel px-3 py-1.5 text-sm transition-colors',
                        social.includes(provider)
                          ? 'border-gold bg-gold/[0.06]'
                          : 'border-rule hover:border-gold',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={social.includes(provider)}
                        onChange={(event) => toggleProvider(provider, event.target.checked)}
                      />
                      <KeyRound className="size-3.5 text-gold" />
                      {t.newProject.providers[provider]}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {shape === 'monorepo' && (
            <div className="mt-6 border-t border-rule pt-5">
              <button
                type="button"
                aria-expanded={advanced}
                onClick={() => setAdvanced((open) => !open)}
                className="flex items-center gap-1.5 text-sm font-medium text-arcane hover:text-gold"
              >
                <ChevronDown
                  className={cx('size-4 transition-transform', !advanced && '-rotate-90')}
                />
                {t.newProject.advanced}
              </button>
              {advanced && (
                <div className="mt-4">
                  <AppNames
                    apps={named}
                    extras={extras}
                    onRename={rename}
                    onAdd={addExtra}
                    onRemove={(id) =>
                      setExtras((current) => current.filter((extra) => extra.id !== id))
                    }
                    onFramework={frameworkOf}
                    problem={fieldError('invalid_app')}
                    hint={adopt === undefined ? undefined : t.adopt.namesHint}
                  />
                </div>
              )}
            </div>
          )}
        </Section>
      </fieldset>

      <div className="mt-10 flex items-center gap-4 border-t border-rule pt-6">
        <Button
          variant="primary"
          onClick={create}
          disabled={
            creating ||
            created !== undefined ||
            adopted !== undefined ||
            (adopt === undefined && (parent === undefined || name === '')) ||
            blocked ||
            apps.length === 0 ||
            unnamed ||
            noWayIn
          }
          className="h-9 px-5"
        >
          {adopt !== undefined
            ? creating
              ? t.adopt.installing
              : t.adopt.install
            : creating
              ? t.newProject.creating
              : t.newProject.create}
        </Button>
        {creating && (
          <span className="text-sm text-muted-foreground">{t.newProject.preparing}</span>
        )}
        {log !== '' && (
          <span className="ml-auto">
            <TerminalToggle open={logOpen} onToggle={toggleLog} failed={failed} />
          </span>
        )}
      </div>

      {creating && <ProgressBar label={t.newProject.creatingLabel} className="relative mt-4" />}

      {/* The CLI's own words: it judged these answers worth a warning, not a refusal. */}
      {created !== undefined && (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-parchment">
            {t.newProject.createdWithWarnings(created.project.name)}
          </p>
          {created.warnings.map((warning) => (
            <Notice key={warning} tone="warning" icon={<AlertTriangle className="text-warning" />}>
              {warning}
            </Notice>
          ))}
          <Button variant="primary" className="h-9 px-5" onClick={() => navigate({ to: '/' })}>
            {t.newProject.continue}
          </Button>
        </div>
      )}

      {/* Adopted: the CLI's warnings, then its prompt, which is what the developer does next. */}
      {adopted !== undefined && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-parchment">{t.adopt.done(adopted.project.name)}</p>
          {/* What was found is warned of above; these are what the answers added. */}
          {adopted.warnings
            .filter((warning) => !adopt?.detected.warnings.includes(warning))
            .map((warning) => (
              <Notice
                key={warning}
                tone="warning"
                icon={<AlertTriangle className="text-warning" />}
              >
                {warning}
              </Notice>
            ))}
          <AdoptionPrompt className="mt-8" prompt={adopted.prompt} />
          <Button
            variant="primary"
            className="h-9 px-5"
            onClick={() => navigate({ to: '/project', search: { path: adopted.project.path } })}
          >
            {t.adopt.openProject}
          </Button>
        </div>
      )}

      {/* An error the CLI did not tie to a field still has to be seen. */}
      {error !== undefined &&
        !['invalid_input', 'invalid_app', 'target_not_empty'].includes(error.code) && (
          <p className="mt-4 text-sm text-destructive">{error.message}</p>
        )}

      {log !== '' && logOpen && (
        <LogBlock className="mt-6 max-h-72">
          {log}
          <div ref={logEnd} />
        </LogBlock>
      )}
    </main>
  )
}

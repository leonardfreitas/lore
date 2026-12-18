// The IPC contract. Imported by main, preload and renderer, so a change breaks both sides at compile time.
import type { Locale, LocaleState } from './locales.ts'

/** A `lore doctor` check, as the CLI reports it. */
export type Check = {
  id: string
  label: string
  status: 'ok' | 'warn' | 'fail'
  detail: string
  required: boolean
}

/** What the Desktop knows about this machine: the Node it found, and what the CLI says about the rest. */
export type Environment = (
  | { ready: boolean; node: { path: string; version: string }; checks: Check[] }
  // Without Node nothing runs, `lore doctor` included, so there are no checks to show.
  | { ready: false; node: undefined; checks: [] }
) & {
  /** Windows only: why the PATH could not be read from the registry, which explains a tool reported missing. */
  pathProblem?: string
}

export type AppType = 'api' | 'web' | 'mobile' | 'worker'

/** What a web app is built with. A project written before 0.8.0 records none, and every web app there was Vite's. */
export type WebFramework = 'vite' | 'next' | 'astro'

/** Where a worker runs, in the same field as a web app's framework. */
export type WorkerKind = 'lambda' | 'vps'

/**
 * An app of a workspace. Its directory under `apps/`, its package and its root script are all its name. Only a web
 * app has a framework. An app of a project `lore init` adopted lives where the team put it: `path`, from the root.
 */
export type App = {
  name: string
  type: AppType
  framework?: WebFramework | WorkerKind
  path?: string
}

/** What `.lore/config.json` holds. The Desktop reads it; only the CLI writes it. */
export type ProjectConfig = {
  /** The Lore version that generated the project; written since 0.1.1, so absent from an older project. */
  lore?: string
  types: AppType[]
  /** A workspace's apps, written since 0.6.0, and every project's since 0.8.0. Absent, one per type, named after it. */
  apps?: App[]
  architecture: 'alone' | 'monorepo'
  multiTenant: boolean
  /** Whether it speaks from messages, or one language written in place. Written since 0.10.0; read as false before. */
  multiLanguage: boolean
  /** The languages it speaks, its base first. Written since 0.10.0; an older project spoke English. */
  languages: ProjectLanguage[]
  /** An MCP server on the api. A project from a CLI older than 0.1.0 has no such field, and is read as false. */
  mcp: boolean
  /** How people sign in. Written since 0.9.0; an older project signed in by password, and is read so. */
  signIn: SignInMethod[]
  /** Email verification and password reset. Written since 0.4.0; an older project is read as false. */
  email: boolean
  /** The social sign-in providers. Written since 0.4.0; an older project is read as none. */
  social: SocialProvider[]
  /** A project built before Lore, which `lore init` gave its conventions to. Written since 1.0.0, only then. */
  adopted?: boolean
  /** Who opens the accounts. Written since 1.3.0; an older project is read as `self`. */
  accounts?: Accounts
  /** The company whose rules it follows, and the commit they came from. Written since 1.5.0, only then. */
  company?: { repository: string; revision: string }
}

/** Who opens the accounts, as `lore new --accounts` takes it: each person, or the staff. */
export type Accounts = 'self' | 'staff'

/** The languages `lore new --languages` accepts: the ones Lore translates its templates into. */
export type ProjectLanguage = 'en' | 'pt-BR' | 'es-419'

/** The ways in `lore new --sign-in` accepts. */
export type SignInMethod = 'password' | 'email-code' | 'phone-code'

/** The providers `lore new --social` accepts. */
export type SocialProvider = 'google' | 'apple'

/** The Lore the Desktop runs, built from its repository: one version for the CLI and the Desktop. */
export type CliStatus = { version: string; clone: string }

/**
 * Whether a newer release of Lore is out, from the tags of the clone this app was built from. `development` is an
 * app built from a working copy on a branch, which git updates; `unreachable` is a clone GitHub would not answer.
 */
export type LoreUpdate =
  | { state: 'current'; version: string }
  | { state: 'available'; version: string; latest: string }
  | { state: 'development'; version: string; clone: string }
  | { state: 'unreachable'; version: string }

/** The editors and terminals found on this machine, by their app names; empty where the Desktop cannot open one. */
export type Openers = { editors: string[]; terminals: string[] }

/** A project's Git state: its branch (undefined when detached) and how many paths have changes. */
export type GitState = { branch?: string; changes: number }

/** A project in the list. `found` is false when the folder, or its `.lore/config.json`, is gone. */
export type Project = {
  path: string
  name: string
  found: boolean
  config?: ProjectConfig
  /** Whether the project was ever synced: `.lore/sync/` holds the last sync's prompt. */
  synced?: boolean
}

/** The answers `lore new` needs. Every question the CLI asks has a flag, and the Desktop fills them all. */
export type NewProject = {
  /** The folder the project is created inside; the CLI creates `<parent>/<name>`. */
  parent: string
  name: string
  /** Every app, by name and type. An app named after its type is one of `--types`; any other is an `--app`. */
  apps: App[]
  architecture: ProjectConfig['architecture']
  multiTenant: boolean
  /** Asked of every project, as tenancy is. */
  multiLanguage: boolean
  /** Exactly one when `multiLanguage` is false; otherwise the base first, then any others. */
  languages: ProjectLanguage[]
  /** Only asked, and only passed, when the types hold both api and web. */
  mcp: boolean
  /** Only asked, and only passed, when the types hold api; absent, each person opens their own. */
  accounts?: Accounts
  /** Only asked, and only passed, when the types hold api and each person opens their own account; at least one. */
  signIn: SignInMethod[]
  /** Only asked, and only passed, when the types hold api and people sign in with a password. */
  email: boolean
  /** Only asked, and only passed, when the types hold api and a web or mobile app, and accounts are `self`. */
  social: SocialProvider[]
  /** The company the project follows, at the commit the form showed; absent, it follows Lore's rules alone. */
  company?: { address: string; revision: string }
}

/** A preset of the company's: answers to `lore new`, any of which it may leave out. */
export type Preset = { name: string; values: Partial<ProjectConfig> }

/**
 * The company a new project would follow: the default one `lore company use` set, fetched now, with its presets.
 * `none` is a machine with no default company; `failed` carries the CLI's code, as `version_mismatch`.
 */
export type CompanyChoice =
  | { state: 'none' }
  | {
      state: 'ready'
      name: string
      address: string
      revision: string
      /** A fetch that failed, the clone Lore had being used, and a preset `lore new` would refuse, left out. */
      warnings: string[]
      presets: Preset[]
    }
  | { state: 'failed'; code: string; message: string }

/** A rule of the company's, under `.lore/company/`: its title, and whether it takes the place of one of Lore's. */
export type CompanyRule = { path: string; title: string; replaces: boolean }

/** A decision of the company's, `.lore/decisions/<date>-<subject>.md`, by its title. */
export type CompanyDecision = { file: string; title: string; date: string }

/** A project the company lists, and where it sits on this machine when the Desktop's list holds it. */
export type ListedProject = { name: string; repository: string; path?: string }

/**
 * The default company, as its screen shows it: read from the clone Lore keeps, fetched now. `copy` is the person's
 * own working copy, where a decision is proposed, once they have chosen it.
 */
export type CompanyOverview =
  | { state: 'none' }
  | { state: 'failed'; message: string }
  | {
      state: 'ready'
      name: string
      address: string
      revision: string
      /** The clone Lore keeps, whose `.lore/` the documents are read from. */
      root: string
      warnings: string[]
      rules: CompanyRule[]
      decisions: CompanyDecision[]
      projects: ListedProject[]
      presets: Preset[]
      copy?: string
    }

/** What a person decides, as `proposeDecision` takes it; the rules are paths under `.lore/company/`. */
export type Proposal = {
  title: string
  decided: string
  options: string
  why: string
  rules: string[]
}

export type ProposeResult =
  | { ok: true; branch: string; file: string; prompt: string }
  | { ok: false; code: string; message: string }

/** Choosing the working copy: canceled, refused with the reason, or kept. */
export type CopyResult = { ok: true; copy: string } | { ok: false; message?: string }

/** An app `lore init --detect` found: where it lives, and what it is built with, as the CLI names it. */
export type FoundApp = App & { path: string; stack: string; warning?: string }

/** What `lore init --detect` answers about a folder, before anything is written. */
export type Detected = {
  name: string
  architecture: ProjectConfig['architecture']
  apps: FoundApp[]
  warnings: string[]
}

/** A failed detection carries the CLI's code, as `not_a_project` for a folder without a `package.json`. */
export type DetectResult =
  | { ok: true; detected: Detected }
  | { ok: false; code: string; message: string }

/** The answers `lore init` needs: `lore new`'s, for a folder that exists rather than one to create. */
export type AdoptProject = Omit<NewProject, 'parent' | 'name'> & { path: string }

/**
 * An adopted project carries the CLI's warnings and the prompt that starts an assistant on it, in the CLI's words.
 */
export type AdoptResult =
  | { ok: true; project: Project; warnings: string[]; prompt: string }
  | { ok: false; code: string; message: string }

/** What `lore sync --json` answers in a project. `context` lists `.lore/` documents as `git diff --name-status` does. */
export type Synced = {
  from: string
  to: string
  company?: { name: string; repository: string; from: string; to: string }
  upToDate: boolean
  adopted: boolean
  branch?: string
  report?: string
  context: string[]
  code: string[]
  teamEdits: string[]
  applied: string[]
  decisions: string[]
  warnings: string[]
  prompt?: string
}

/** A failed sync carries the CLI's code and message, shown as they are. */
export type SyncResult =
  | { ok: true; synced: Synced; project: Project }
  | { ok: false; code: string; message: string }

/** What `lore learn --json` answers: the projects whose `.context/` changed, and the prompt for Lore's clone. */
export type Learned = {
  lessons: { name: string; path: string; from: string | null; to: string }[]
  warnings: string[]
  record: string
  clone: string
  prompt?: string
}

export type LearnResult =
  | { ok: true; learned: Learned }
  | { ok: false; code: string; message: string }

/** What `lore check` finds: an error fails it, and only a file of Lore's edited by hand is one. */
export type Finding = {
  level: 'error' | 'warning'
  code: string
  message: string
  path?: string
}

/** A rule of `.context/` that replaces one of `.lore/`, from its `Replaces .lore/<path>: <why>` line. */
export type Exception = { file: string; replaces: string; reason: string }

/** What `lore check --json` answers in a project. */
export type Checked = {
  scope: 'project' | 'company'
  passed: boolean
  findings: Finding[]
  exceptions: Exception[]
  company?: {
    name: string
    repository: string
    revision: string
    latest: string
    behind: number
    warning?: string
  }
}

export type CheckResult =
  | { ok: true; checked: Checked }
  | { ok: false; code: string; message: string }

/** What adding a folder came to: a project, or a folder without Lore, which can take `lore init`. */
export type Added = { project: Project } | { adoptable: string }

/** The answers `lore add` needs: the type, and a name when it is not the type's own. */
export type AddApp = { type: AppType; framework?: WebFramework; name?: string }

/**
 * A failed `lore add` carries the CLI's own error code: `invalid_app` for a name or type it refuses,
 * `version_mismatch` when the project was generated by another Lore, with the command that adds to it.
 */
export type AddResult =
  | { ok: true; project: Project }
  | { ok: false; code: string; message: string }

/**
 * A failed creation carries the CLI's own error code, which the Desktop branches on:
 * `invalid_input` belongs beside the name, `target_not_empty` beside the folder. The CLI also answers
 * `invalid_input` for a combination of flags, but the form never sends one (`src/shared/questions.ts`), so what
 * reaches it is about the name.
 * A created project carries the CLI's `warnings`: consequences of the answers it did not refuse, in its words.
 */
export type CreateResult =
  | { ok: true; project: Project; warnings: string[] }
  | { ok: false; code: string; message: string }

/** What the preload bridge exposes on `window.lore`. The renderer has nothing else. */
export type Bridge = {
  /** `process.platform`, which names the file manager and lays out the window's title bar. */
  platform: string
  environment: () => Promise<Environment>
  /**
   * Lets the user pick the node executable by hand, when no PATH and no usual folder has one. It is kept for the
   * next launch, and the new report comes back; a file that does not run as Node is refused.
   */
  chooseNode: () => Promise<
    { ok: true; environment: Environment } | { ok: false; reason: 'canceled' | 'not_node' }
  >
  /** Puts text on the system clipboard, through the main process, whether or not the window has focus. */
  copy: (text: string) => Promise<void>
  /** Opens an `http` or `https` address in the user's browser. Nothing else is opened this way. */
  openExternal: (url: string) => Promise<void>
  /**
   * The language the Desktop speaks, which the main process owns: it is kept in the app's settings, and the menu
   * follows it too.
   */
  locale: {
    /** The language in use, and whether the user chose it (otherwise it is the system's). */
    get: () => Promise<LocaleState>
    /** Keeps the user's choice and switches every surface to it; undefined forgets it and follows the system. */
    set: (locale: Locale | undefined) => Promise<LocaleState>
    /** Called when the language changes, from this window or another. */
    onChange: (listener: (state: LocaleState) => void) => () => void
  }
  cli: {
    /** The Lore in use. */
    status: () => Promise<CliStatus>
    /** Asks GitHub for Lore's releases, without fetching anything. */
    checkUpdate: () => Promise<LoreUpdate>
    /**
     * Brings Lore to its latest release and builds the new app while this one runs; false when that failed, and then
     * nothing changed. The log arrives through `onUpdateLog`.
     */
    update: () => Promise<boolean>
    onUpdateLog: (listener: (chunk: string) => void) => () => void
    /** Quits, and the installer puts the new app in place and opens it. */
    restartIntoUpdate: () => Promise<void>
  }
  projects: {
    list: () => Promise<Project[]>
    /**
     * Opens the folder picker and adds what was chosen; a folder without `.lore/config.json` comes back as
     * adoptable instead. Undefined when the user cancelled.
     */
    add: () => Promise<Added | undefined>
    /** Opens the folder picker for a project that exists, to adopt it. */
    chooseExisting: () => Promise<string | undefined>
    /** Runs `lore init --detect` in the folder: what it holds, and nothing written. */
    detect: (path: string) => Promise<DetectResult>
    /** Runs `lore init` in the folder, and adds it to the list. */
    adopt: (input: AdoptProject) => Promise<AdoptResult>
    /** The prompt that starts an assistant on an adopted project, from `lore init --prompt`. */
    adoptionPrompt: () => Promise<string>
    /** Runs `lore sync` in the project; the log arrives through `onSyncLog` while it runs. */
    sync: (path: string) => Promise<SyncResult>
    onSyncLog: (listener: (chunk: string) => void) => () => void
    /** The prompt of the project's last sync, from `lore sync --prompt`; undefined when it has none. */
    syncPrompt: (path: string) => Promise<string | undefined>
    /** The company a new project would follow, fetched now, and its presets. */
    company: () => Promise<CompanyChoice>
    /** Runs `lore check` in the project, fetching its company first. */
    check: (path: string) => Promise<CheckResult>
    /** Runs `lore check` in every project of the list that is found, fetching each company once; keyed by path. */
    checkAll: () => Promise<Record<string, CheckResult>>
    /** Runs `lore learn` over every project in the list that is found; the projects are only read. */
    learn: () => Promise<LearnResult>
    remove: (path: string) => Promise<void>
    /** Opens the project's folder in the system's file manager. */
    reveal: (path: string) => Promise<void>
    /** The project's branch and uncommitted changes; undefined when it is not a Git repository. */
    git: (path: string) => Promise<GitState | undefined>
    /** The editors and terminals the project can be opened in. */
    openers: () => Promise<Openers>
    /** Opens the project in one of `openers()`; false when that app is unknown or would not open. */
    openIn: (app: string, path: string) => Promise<boolean>
    /** Runs `lore new`; the log arrives through `onCreateLog` while it runs. */
    create: (input: NewProject) => Promise<CreateResult>
    /** Opens the folder picker for where a new project goes. */
    chooseParent: () => Promise<string | undefined>
    onCreateLog: (listener: (chunk: string) => void) => () => void
    /** Runs `lore add` in a workspace; the log arrives through `onAddLog` while it runs. */
    addApp: (path: string, input: AddApp) => Promise<AddResult>
    onAddLog: (listener: (chunk: string) => void) => () => void
  }
  company: {
    /** The default company, fetched now: its rules, decisions, listed projects and presets. */
    overview: () => Promise<CompanyOverview>
    /** Picks the person's working copy of the company's repository, which must be a clone of it. */
    chooseCopy: () => Promise<CopyResult>
    /** Writes the decision in the working copy, on a branch of its own, and answers the assistant's prompt. */
    propose: (proposal: Proposal) => Promise<ProposeResult>
  }
  docs: {
    /** Reads one document of a project's `.lore/`; `INDEX.md` when none is given. */
    read: (
      project: string,
      document?: string,
    ) => Promise<{ ok: true; text: string } | { ok: false; message: string }>
    /** Opens the document in whatever the system uses for markdown, usually the editor. */
    openInEditor: (project: string, document: string) => Promise<void>
  }
}

export const CHANNELS = {
  environment: 'lore:environment',
  chooseNode: 'lore:environment:choose-node',
  localeGet: 'lore:locale:get',
  localeSet: 'lore:locale:set',
  localeChanged: 'lore:locale:changed',
  cliStatus: 'lore:cli:status',
  cliCheckUpdate: 'lore:cli:check-update',
  cliUpdate: 'lore:cli:update',
  cliUpdateLog: 'lore:cli:update-log',
  cliRestartIntoUpdate: 'lore:cli:restart-into-update',
  projectsList: 'lore:projects:list',
  projectsAdd: 'lore:projects:add',
  projectsChooseExisting: 'lore:projects:choose-existing',
  projectsDetect: 'lore:projects:detect',
  projectsAdopt: 'lore:projects:adopt',
  projectsAdoptionPrompt: 'lore:projects:adoption-prompt',
  projectsSync: 'lore:projects:sync',
  projectsSyncLog: 'lore:projects:sync-log',
  projectsSyncPrompt: 'lore:projects:sync-prompt',
  projectsLearn: 'lore:projects:learn',
  projectsCompany: 'lore:projects:company',
  projectsCheck: 'lore:projects:check',
  projectsCheckAll: 'lore:projects:check-all',
  projectsRemove: 'lore:projects:remove',
  projectsReveal: 'lore:projects:reveal',
  projectsOpeners: 'lore:projects:openers',
  projectsGit: 'lore:projects:git',
  projectsOpenIn: 'lore:projects:open-in',
  projectsCreate: 'lore:projects:create',
  projectsChooseParent: 'lore:projects:choose-parent',
  projectsCreateLog: 'lore:projects:create-log',
  projectsAddApp: 'lore:projects:add-app',
  projectsAddLog: 'lore:projects:add-log',
  companyOverview: 'lore:company:overview',
  companyChooseCopy: 'lore:company:choose-copy',
  companyPropose: 'lore:company:propose',
  docsRead: 'lore:docs:read',
  docsOpenInEditor: 'lore:docs:open-in-editor',
  openExternal: 'lore:open-external',
  copy: 'lore:copy',
} as const

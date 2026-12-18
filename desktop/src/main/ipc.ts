// Every channel the renderer can reach, in one place. The names and shapes come from the shared contract.

import type { BrowserWindow } from 'electron'
import { app, clipboard, dialog, ipcMain, shell } from 'electron'
import {
  type AddApp,
  type AdoptProject,
  CHANNELS,
  type CliStatus,
  type Environment,
  type NewProject,
  type Proposal,
} from '../shared/ipc.ts'
import { isLocale, type Locale, type LocaleState } from '../shared/locales.ts'
import { addApp } from './add.ts'
import { checkAll, checkOne } from './check.ts'
import { companyOverview, copyProblem, propose } from './company.ts'
import {
  adoptionPrompt,
  adoptProject,
  companyForNew,
  createProject,
  detectProject,
} from './create.ts'
import { documentPath, readDocument } from './docs.ts'
import { applyShellPath } from './environment.ts'
import { gitState } from './git.ts'
import type { MainDictionary } from './i18n/en.ts'
import { learnFromProjects } from './learn.ts'
import { openers, openIn } from './open-in.ts'
import { NotAProject, type Projects } from './projects.ts'
import { checkLoreUpdate, restartIntoUpdate, updateLore } from './self-update.ts'
import type { Settings } from './settings.ts'
import { syncProjectAt, syncPrompt } from './sync.ts'

type Wiring = {
  /** The newer Desktop the notice last found, if any. */
  cliStatus: () => Promise<CliStatus>
  projects: Projects
  /** What the Desktop remembers: here, the working copy of each company's repository. */
  settings: Settings
  windows: () => BrowserWindow[]
  environment: () => Promise<Environment>
  /** Keeps a node executable the user picked; false when it does not run as Node. */
  keepNode: (path: string) => Promise<boolean>
  /** The words of the language in use, for the native dialogs opened from here. */
  words: () => MainDictionary
  locale: {
    get: () => LocaleState
    /** Keeps the choice, or forgets it on undefined, and switches every surface; the language now in use. */
    set: (locale: Locale | undefined) => LocaleState
  }
}

export function register({
  projects,
  settings,
  windows,
  environment,
  keepNode,
  cliStatus,
  words,
  locale,
}: Wiring): void {
  // Every channel waits for the PATH the Desktop runs commands with, which Windows reads in the background.
  const handle: typeof ipcMain.handle = (channel, listener) =>
    ipcMain.handle(channel, async (event, ...args) => {
      await applyShellPath()
      return listener(event, ...args)
    })

  const send = (channel: string, ...args: unknown[]) => {
    for (const window of windows()) window.webContents.send(channel, ...args)
  }

  handle(CHANNELS.environment, () => environment())
  handle(CHANNELS.localeGet, () => locale.get())
  handle(CHANNELS.localeSet, (_event, chosen: unknown) => {
    // Anything but a known language or undefined is refused, so the settings never keep one the app cannot speak.
    if (chosen !== undefined && !isLocale(chosen)) return locale.get()
    return locale.set(chosen)
  })
  handle(CHANNELS.chooseNode, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      message: words().dialogs.chooseNode,
      ...(process.platform === 'win32' ? { filters: [{ name: 'Node', extensions: ['exe'] }] } : {}),
    })
    const [chosen] = filePaths

    if (canceled || chosen === undefined) return { ok: false as const, reason: 'canceled' as const }
    if (!(await keepNode(chosen))) return { ok: false as const, reason: 'not_node' as const }

    return { ok: true as const, environment: await environment() }
  })
  handle(CHANNELS.cliStatus, () => cliStatus())
  handle(CHANNELS.cliCheckUpdate, async () => {
    const { version, clone } = await cliStatus()
    return checkLoreUpdate(clone, version)
  })
  handle(CHANNELS.cliUpdate, async () =>
    updateLore((await cliStatus()).clone, (chunk) => send(CHANNELS.cliUpdateLog, chunk)),
  )
  handle(CHANNELS.cliRestartIntoUpdate, async () => {
    restartIntoUpdate((await cliStatus()).clone, process.pid)
    app.quit()
  })

  handle(CHANNELS.projectsList, () => projects.list())
  handle(CHANNELS.projectsAdd, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      message: words().dialogs.chooseProject,
    })
    const [chosen] = filePaths

    if (canceled || chosen === undefined) return undefined

    // The CLI owns what a project is; the Desktop only checks for the file that says so. A folder without it is
    // offered `lore init`.
    try {
      return { project: projects.add(chosen) }
    } catch (problem) {
      if (problem instanceof NotAProject) return { adoptable: problem.path }
      throw problem
    }
  })
  handle(CHANNELS.projectsChooseExisting, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      message: words().dialogs.chooseExisting,
    })

    return canceled ? undefined : filePaths[0]
  })
  handle(CHANNELS.projectsDetect, (_event, path: string) => detectProject(path))
  handle(CHANNELS.projectsAdopt, (_event, input: AdoptProject) => adoptProject(input, projects))
  handle(CHANNELS.projectsAdoptionPrompt, () => adoptionPrompt())
  handle(CHANNELS.projectsSync, (_event, path: string) =>
    // The log streams while the engine generates the references: the older one is most of the wait.
    syncProjectAt(path, projects, {
      onLog: (chunk) => send(CHANNELS.projectsSyncLog, chunk),
    }),
  )
  handle(CHANNELS.projectsSyncPrompt, (_event, path: string) => syncPrompt(path))
  handle(CHANNELS.projectsLearn, () => learnFromProjects(projects))
  handle(CHANNELS.projectsCompany, () => companyForNew())
  handle(CHANNELS.projectsCheck, (_event, path: string) => checkOne(path))
  handle(CHANNELS.projectsCheckAll, () => checkAll(projects))
  handle(CHANNELS.projectsRemove, (_event, path: string) => projects.remove(path))
  handle(CHANNELS.projectsReveal, (_event, path: string) => shell.openPath(path))
  handle(CHANNELS.projectsOpeners, () => openers())
  handle(CHANNELS.projectsGit, (_event, path: string) => gitState(path))
  handle(CHANNELS.projectsOpenIn, (_event, app: string, path: string) => openIn(app, path))
  handle(CHANNELS.projectsChooseParent, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
      message: words().dialogs.chooseParent,
    })

    return canceled ? undefined : filePaths[0]
  })
  handle(CHANNELS.projectsCreate, (_event, input: NewProject) =>
    // The log streams while the engine runs: `pnpm install` is most of the wait.
    createProject(input, projects, {
      onLog: (chunk) => send(CHANNELS.projectsCreateLog, chunk),
    }),
  )
  handle(CHANNELS.projectsAddApp, (_event, path: string, input: AddApp) =>
    addApp(path, input, projects, {
      onLog: (chunk) => send(CHANNELS.projectsAddLog, chunk),
    }),
  )
  handle(CHANNELS.companyOverview, () =>
    companyOverview(projects, settings.read().companyCopies ?? {}),
  )
  handle(CHANNELS.companyChooseCopy, async () => {
    const company = await companyOverview(projects, {})
    if (company.state !== 'ready') return { ok: false as const }

    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      message: words().dialogs.chooseCopy(company.name),
    })
    const [chosen] = filePaths
    if (canceled || chosen === undefined) return { ok: false as const }

    const problem = await copyProblem(chosen, company.address)
    if (problem !== undefined) return { ok: false as const, message: problem }

    const copies = settings.read().companyCopies ?? {}
    settings.write({ companyCopies: { ...copies, [company.address]: chosen } })
    return { ok: true as const, copy: chosen }
  })
  handle(CHANNELS.companyPropose, async (_event, proposal: Proposal) => {
    const company = await companyOverview(projects, settings.read().companyCopies ?? {})

    if (company.state !== 'ready' || company.copy === undefined) {
      return {
        ok: false as const,
        code: 'no_copy',
        message: "Choose your working copy of the company's repository first.",
      }
    }

    return propose(company.copy, proposal)
  })
  handle(CHANNELS.docsRead, async (_event, project: string, document?: string) => {
    try {
      return { ok: true as const, text: await readDocument(project, document) }
    } catch (problem) {
      return { ok: false as const, message: (problem as Error).message }
    }
  })
  handle(CHANNELS.docsOpenInEditor, (_event, project: string, document: string) =>
    shell.openPath(documentPath(project, document)),
  )
  handle(CHANNELS.copy, (_event, text: string) => clipboard.writeText(text))
  handle(CHANNELS.openExternal, (_event, url: string) => {
    // Only the web goes to the browser; anything else would be a way to open arbitrary files.
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
  })
}

// The Electron side: the window and the IPC handlers.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import squirrelStartup from 'electron-squirrel-startup'
import { setRoot } from '../../../engine/src/root.ts'
import { CHANNELS, type CliStatus } from '../shared/ipc.ts'
import { FALLBACK_LOCALE, type Locale } from '../shared/locales.ts'
import {
  applyShellPath,
  chooseNode,
  findNode,
  machineReport,
  nodeAt,
  pathProblem,
} from './environment.ts'
import { MAIN_DICTIONARIES } from './i18n/dictionaries.ts'
import { register } from './ipc.ts'
import { Language } from './language.ts'
import { applyMenu } from './menu.ts'
import { Projects } from './projects.ts'
import { Settings } from './settings.ts'

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined
declare const MAIN_WINDOW_VITE_NAME: string

// Forge builds the main process as CommonJS, where `import.meta.dirname` is undefined: use `__dirname`.
const here = __dirname

// Before anything else: opened from Finder, the app would not even see the user's Node.
void applyShellPath()

const mac = process.platform === 'darwin'

// Squirrel.Windows starts the app with --squirrel-install, -updated, -uninstall or -obsolete around installing it.
// electron-squirrel-startup makes or removes the shortcuts for those and quits once Update.exe is done; until then
// nothing else starts.
const squirrelEvent = squirrelStartup

// One Desktop at a time: opening it again brings the running one forward.
const primary = !squirrelEvent && app.requestSingleInstanceLock()
if (!primary && !squirrelEvent) app.quit()

// The list of projects the user keeps, beside the app's own data: nothing of it belongs in a project.
const projects = new Projects(join(app.getPath('userData'), 'projects.json'))
// The node executable the user picked, when this machine's PATH has none: used before the PATH from then on.
const settings = new Settings(join(app.getPath('userData'), 'settings.json'))
chooseNode(settings.read().node)

/**
 * The language in use, settled once the app is ready (Chromium's locale is only known then): the user's choice from
 * settings.json, or else the first of the system's preferred languages the Desktop speaks, or else Chromium's
 * locale, or else English.
 */
const language = new Language(settings, () => ({
  preferred: app.getPreferredSystemLanguages(),
  fallback: app.getLocale(),
}))

/** The language in use, which the menu and the native dialogs speak. */
let locale: Locale = FALLBACK_LOCALE

function settleLocale(): void {
  locale = language.state().locale
}

/** The words of the language in use, for everything outside the window. */
const words = () => MAIN_DICTIONARIES[locale]

/**
 * The files Lore's engine reads, its templates, knowledge base, release notes and manifest, as plain files outside
 * `app.asar`. `scripts/embed-lore.mjs` lays them out in `resources/lore/`, and Forge copies that folder beside the
 * archive.
 */
function loreRoot(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'lore')
    : join(app.getAppPath(), 'resources', 'lore')
}

/** The Lore the Desktop runs: one version for the repository, the CLI and the Desktop. */
async function cliStatus(): Promise<CliStatus> {
  const { version, clone } = JSON.parse(readFileSync(join(loreRoot(), 'package.json'), 'utf8')) as {
    version: string
    clone: string
  }

  return { version, clone }
}

/** The PNG icon, beside Lore's files once packaged (forge.config.js), in build/ during development. */
function pngIcon(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(app.getAppPath(), 'build', 'icon.png')
}

/**
 * Off macOS a hidden title bar takes the window's controls with it, and `titleBarOverlay` draws them back over the
 * top right corner. Its height is the strip above the content (`h-10` in src/renderer/router.tsx), and its colours
 * are the night and parchment of src/renderer/index.css, so the controls sit on the strip as the traffic lights do.
 */
const TITLE_BAR_OVERLAY = { color: '#16121f', symbolColor: '#ece3cf', height: 40 }
/** The night of src/renderer/index.css, so the window opens dark rather than flashing white before the page draws. */
const NIGHT = '#16121f'

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: NIGHT,
    ...(mac
      ? { titleBarStyle: 'hiddenInset' as const }
      : { titleBarStyle: 'hidden' as const, titleBarOverlay: TITLE_BAR_OVERLAY }),
    // Linux shows it in the window switcher and the dock; macOS and Windows take theirs from the bundle and the exe.
    ...(process.platform === 'linux' ? { icon: pngIcon() } : {}),
    webPreferences: {
      preload: join(here, 'preload.js'),
      // The renderer reaches Node only through the bridge in the preload.
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    window.loadFile(join(here, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }

  return window
}

/** Brings the window forward, making one if none is open. */
function showWindow(): void {
  const window = BrowserWindow.getAllWindows()[0] ?? createWindow()
  window.show()
  window.focus()
}

app.on('second-instance', () => showWindow())

app.whenReady().then(() => {
  if (!primary) return

  // The engine is bundled into this file, so it reads Lore's files from where the app carries them.
  setRoot(loreRoot())
  settleLocale()
  applyMenu(words())

  register({
    projects,
    settings,
    cliStatus,
    windows: () => BrowserWindow.getAllWindows(),
    words,
    locale: {
      get: () => language.state(),
      // Every surface follows at once: the menu is rebuilt, and every window is told.
      set: (chosen) => {
        const state = language.choose(chosen)
        locale = state.locale
        applyMenu(words())
        for (const window of BrowserWindow.getAllWindows()) {
          window.webContents.send(CHANNELS.localeChanged, state)
        }
        return state
      },
    },
    keepNode: async (path) => {
      if ((await nodeAt(path)) === undefined) return false
      settings.write({ node: path })
      chooseNode(path)
      return true
    },
    environment: async () => {
      const node = await findNode()
      const problem = pathProblem()
      const extra = problem === undefined ? {} : { pathProblem: problem }

      if (node === undefined) return { ready: false, node: undefined, checks: [], ...extra }

      const report = await machineReport(node)

      return { ready: report.ready, node, checks: report.checks, ...extra }
    },
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Closing the window off macOS quits the Desktop; macOS keeps the app in the Dock, as its apps do.
app.on('window-all-closed', () => {
  if (!mac) app.quit()
})

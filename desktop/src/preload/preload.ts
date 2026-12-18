// The bridge, and nothing else: it exposes the contract, never Node itself.
import { contextBridge, ipcRenderer } from 'electron'
import { type AdoptProject, type Bridge, CHANNELS, type NewProject } from '../shared/ipc.ts'
import type { LocaleState } from '../shared/locales.ts'

const bridge: Bridge = {
  platform: process.platform,
  environment: () => ipcRenderer.invoke(CHANNELS.environment),
  chooseNode: () => ipcRenderer.invoke(CHANNELS.chooseNode),
  copy: (text: string) => ipcRenderer.invoke(CHANNELS.copy, text),
  openExternal: (url: string) => ipcRenderer.invoke(CHANNELS.openExternal, url),
  locale: {
    get: () => ipcRenderer.invoke(CHANNELS.localeGet),
    set: (locale) => ipcRenderer.invoke(CHANNELS.localeSet, locale),
    onChange: (listener) => {
      const handler = (_event: unknown, state: LocaleState) => listener(state)
      ipcRenderer.on(CHANNELS.localeChanged, handler)
      return () => {
        ipcRenderer.off(CHANNELS.localeChanged, handler)
      }
    },
  },
  cli: {
    status: () => ipcRenderer.invoke(CHANNELS.cliStatus),
    checkUpdate: () => ipcRenderer.invoke(CHANNELS.cliCheckUpdate),
    update: () => ipcRenderer.invoke(CHANNELS.cliUpdate),
    onUpdateLog: (listener) => {
      const handler = (_event: unknown, chunk: string) => listener(chunk)
      ipcRenderer.on(CHANNELS.cliUpdateLog, handler)
      return () => {
        ipcRenderer.off(CHANNELS.cliUpdateLog, handler)
      }
    },
    restartIntoUpdate: () => ipcRenderer.invoke(CHANNELS.cliRestartIntoUpdate),
  },
  projects: {
    list: () => ipcRenderer.invoke(CHANNELS.projectsList),
    add: () => ipcRenderer.invoke(CHANNELS.projectsAdd),
    chooseExisting: () => ipcRenderer.invoke(CHANNELS.projectsChooseExisting),
    detect: (path: string) => ipcRenderer.invoke(CHANNELS.projectsDetect, path),
    adopt: (input: AdoptProject) => ipcRenderer.invoke(CHANNELS.projectsAdopt, input),
    adoptionPrompt: () => ipcRenderer.invoke(CHANNELS.projectsAdoptionPrompt),
    sync: (path: string) => ipcRenderer.invoke(CHANNELS.projectsSync, path),
    onSyncLog: (listener) => {
      const handler = (_event: unknown, chunk: string) => listener(chunk)
      ipcRenderer.on(CHANNELS.projectsSyncLog, handler)
      return () => {
        ipcRenderer.off(CHANNELS.projectsSyncLog, handler)
      }
    },
    syncPrompt: (path: string) => ipcRenderer.invoke(CHANNELS.projectsSyncPrompt, path),
    company: () => ipcRenderer.invoke(CHANNELS.projectsCompany),
    check: (path) => ipcRenderer.invoke(CHANNELS.projectsCheck, path),
    checkAll: () => ipcRenderer.invoke(CHANNELS.projectsCheckAll),
    learn: () => ipcRenderer.invoke(CHANNELS.projectsLearn),
    remove: (path: string) => ipcRenderer.invoke(CHANNELS.projectsRemove, path),
    reveal: (path: string) => ipcRenderer.invoke(CHANNELS.projectsReveal, path),
    openers: () => ipcRenderer.invoke(CHANNELS.projectsOpeners),
    git: (path: string) => ipcRenderer.invoke(CHANNELS.projectsGit, path),
    openIn: (app: string, path: string) => ipcRenderer.invoke(CHANNELS.projectsOpenIn, app, path),
    create: (input: NewProject) => ipcRenderer.invoke(CHANNELS.projectsCreate, input),
    chooseParent: () => ipcRenderer.invoke(CHANNELS.projectsChooseParent),
    addApp: (path, input) => ipcRenderer.invoke(CHANNELS.projectsAddApp, path, input),
    onAddLog: (listener) => {
      const handler = (_event: unknown, chunk: string) => listener(chunk)
      ipcRenderer.on(CHANNELS.projectsAddLog, handler)
      return () => {
        ipcRenderer.off(CHANNELS.projectsAddLog, handler)
      }
    },
    onCreateLog: (listener) => {
      const handler = (_event: unknown, chunk: string) => listener(chunk)
      ipcRenderer.on(CHANNELS.projectsCreateLog, handler)
      return () => {
        ipcRenderer.off(CHANNELS.projectsCreateLog, handler)
      }
    },
  },
  company: {
    overview: () => ipcRenderer.invoke(CHANNELS.companyOverview),
    chooseCopy: () => ipcRenderer.invoke(CHANNELS.companyChooseCopy),
    propose: (proposal) => ipcRenderer.invoke(CHANNELS.companyPropose, proposal),
  },
  docs: {
    read: (project, document) => ipcRenderer.invoke(CHANNELS.docsRead, project, document),
    openInEditor: (project, document) =>
      ipcRenderer.invoke(CHANNELS.docsOpenInEditor, project, document),
  },
}

contextBridge.exposeInMainWorld('lore', bridge)

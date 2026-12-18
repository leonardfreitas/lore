// Every word the main process shows outside the window, in English: the app menu and native dialogs. Every other dictionary is typed by this one, so a key missing there breaks the build.

export const en = {
  dialogs: {
    chooseNode: 'Choose the node executable',
    chooseProject: 'Choose a project folder: a Lore project, or one to install Lore in',
    chooseExisting: 'Choose the root of the project to install Lore in',
    chooseParent: 'Choose where the new project folder goes',
    chooseCopy: (company: string) =>
      `Choose your working copy of ${company}'s rules, a clone of its repository`,
  },
  /** The application menu, by the names each system gives its standard items. */
  menu: {
    about: (app: string) => `About ${app}`,
    services: 'Services',
    hide: (app: string) => `Hide ${app}`,
    hideOthers: 'Hide Others',
    showAll: 'Show All',
    quitApp: (app: string) => `Quit ${app}`,
    file: 'File',
    closeWindow: 'Close Window',
    /** Windows calls quitting an app Exit; Linux, Quit. */
    exit: (platform: string): string => (platform === 'win32' ? 'Exit' : 'Quit'),
    /** macOS and Windows name some menus differently in other languages, so these take the platform. */
    edit: (_platform: string) => 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    pasteAndMatchStyle: 'Paste and Match Style',
    delete: 'Delete',
    selectAll: 'Select All',
    view: (_platform: string) => 'View',
    reload: 'Reload',
    forceReload: 'Force Reload',
    toggleDevTools: 'Toggle Developer Tools',
    resetZoom: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    toggleFullScreen: 'Toggle Full Screen',
    window: 'Window',
    minimize: 'Minimize',
    zoom: 'Zoom',
    front: 'Bring All to Front',
    close: 'Close',
  },
}

export type MainDictionary = typeof en

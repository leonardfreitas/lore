import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Where Lore's files sit: the templates, the knowledge base, the release notes, and the manifest that holds the
// version and, in a packaged Desktop, the clone. The CLI runs from the repository, or from its npm package, two levels
// above engine/src/ in both. The Desktop bundles the engine, where that path means nothing, so it names its own folder
// first.
let chosen: string | undefined

/** Points the engine at Lore's files; with no path, back at the repository or package its sources sit in. */
export function setRoot(path?: string): void {
  chosen = path
}

export function loreRoot(): string {
  return chosen ?? join(import.meta.dirname, '..', '..')
}

// Where Lore's installer keeps its clone, which LORE_HOME moves: the defaults of install.sh and install.ps1.
function installerHome(): string {
  if (process.env.LORE_HOME) {
    return process.env.LORE_HOME
  }

  return process.platform === 'win32'
    ? join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Lore', 'lore')
    : join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'lore')
}

/**
 * Lore's clone, which holds the tags of the versions published before npm, what `lore learn` records, and the
 * installer: the clone a packaged Desktop's manifest names, which embed-lore.mjs records at build time; Lore's root
 * when it is a clone; or the installer's. The CLI installed from npm has none unless the installer also ran.
 */
export function loreClone(): string | undefined {
  const root = loreRoot()
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    clone?: string
  }

  if (manifest.clone !== undefined) {
    return manifest.clone
  }

  // A worktree's .git is a file, which counts as much as a folder.
  return [root, installerHome()].find((candidate) => existsSync(join(candidate, '.git')))
}

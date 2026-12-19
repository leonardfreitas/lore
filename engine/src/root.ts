import { existsSync } from 'node:fs'
import { join } from 'node:path'

// Where Lore's files sit: the templates, the knowledge base, the release notes, and the manifest that holds the
// version. The CLI runs from the repository, or from its npm package, two levels above engine/src/ in both. A test
// names another folder.
let chosen: string | undefined

/** Points the engine at Lore's files; with no path, back at the repository or package its sources sit in. */
export function setRoot(path?: string): void {
  chosen = path
}

export function loreRoot(): string {
  return chosen ?? join(import.meta.dirname, '..', '..')
}

/**
 * Lore's root when it is a clone of Lore's repository, which holds the tags of the versions published before npm; the
 * CLI installed from npm has none. A worktree's .git is a file, which counts as much as a folder.
 */
export function loreClone(): string | undefined {
  const root = loreRoot()

  return existsSync(join(root, '.git')) ? root : undefined
}

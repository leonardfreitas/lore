import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Where Lore's files sit: the templates, the knowledge base, the release notes, and the manifest that holds the
// version and, in a packaged Desktop, the clone. The CLI runs from the repository, two levels above engine/src/. The
// Desktop bundles the engine, where that path means nothing, so it names its own folder first.
let chosen: string | undefined

/** Points the engine at Lore's files; with no path, back at the repository its sources sit in. */
export function setRoot(path?: string): void {
  chosen = path
}

export function loreRoot(): string {
  return chosen ?? join(import.meta.dirname, '..', '..')
}

/**
 * Lore's clone, which holds the tags and what `lore learn` records: Lore's root itself, or, for a packaged Desktop,
 * the clone its manifest names, which embed-lore.mjs records at build time.
 */
export function loreClone(): string {
  const root = loreRoot()
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    clone?: string
  }

  return manifest.clone ?? root
}

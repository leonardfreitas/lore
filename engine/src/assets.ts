import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { loreRoot } from './root.ts'

// `notes` is docs/upgrading.md, which `lore sync` quotes into a project's report.
export type Assets = { templates: string; knowledge: string; notes: string }

// What the engine generates from, under Lore's root: the repository, or the folder a packaged Desktop carries, which
// keeps the same layout.
export function assetsFor(root: string = loreRoot()): Assets {
  return {
    templates: join(root, 'templates'),
    knowledge: join(root, '.lore-templates'),
    notes: join(root, 'docs', 'upgrading.md'),
  }
}

export function requireAssets(assets: Assets): Assets {
  for (const path of Object.values(assets)) {
    if (!existsSync(path)) {
      throw new Error(`Cannot find ${path}`)
    }
  }

  return assets
}

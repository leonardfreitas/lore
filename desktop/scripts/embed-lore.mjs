// Lays out the files Lore's engine reads in resources/lore, from this repository: the templates and the knowledge
// base it copies, the release notes `lore upgrade` quotes, and a manifest with Lore's version and the path of this
// clone. The engine itself is bundled into the main process, and takes this folder as its root (engine/src/root.ts).
// Forge copies the folder next to app.asar (extraResource).
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

const desktop = join(import.meta.dirname, '..')
const repository = join(desktop, '..')
const target = join(desktop, 'resources', 'lore')

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })

// Only as committed, so a template's local node_modules, .env or build output never reaches the app. A committed file
// is copied as it stands in the working tree.
const committed = execFileSync(
  'git',
  ['ls-files', '--', 'templates', '.lore-templates', 'docs/upgrading.md'],
  { cwd: repository, encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean)

for (const file of committed) {
  const from = join(repository, file)

  // A file deleted in the working tree but not yet in Git is gone.
  if (!existsSync(from)) continue

  mkdirSync(dirname(join(target, file)), { recursive: true })
  cpSync(from, join(target, file))
}

// The manifest the engine reads its version from, and the clone whose tags `lore upgrade` checks the CLI of a
// project's version out from.
const { version } = JSON.parse(readFileSync(join(repository, 'package.json'), 'utf8'))

writeFileSync(
  join(target, 'package.json'),
  `${JSON.stringify({ name: 'lore', version, clone: repository, private: true }, null, 2)}\n`,
)

console.log(`Embedded Lore ${version} from this repository:`, readdirSync(target).join(', '))

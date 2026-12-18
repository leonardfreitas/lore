import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CliError } from './output.ts'

// Lore was called Prumo, and Prumo 1.0.0 generates what Lore 1.0.0 does but for the name. So a Prumo 1.0.0 project
// becomes a Lore 1.0.0 one by its name alone: `.prumo/` is renamed, and the name changes in every file Git tracks.
const PRUMO = '1.0.0'

export type Converted = {
  from: string
  to: string
  // Root-relative, with `/`: the files whose text changed, after the rename.
  changed: string[]
  // Whether `.prumo/upgrades/` held Prumo's upgrade reports, which the conversion removed.
  removedUpgrades: boolean
}

/** Whether this folder is a Prumo project, which `lore init` converts rather than adopts. */
export function isPrumoProject(root: string): boolean {
  return existsSync(join(root, '.prumo'))
}

// Prumo, wherever a letter does not come before it, so a word such as "aprumo" is left alone.
const NAME = /(?<!\p{L})(PRUMO|Prumo|prumo)/gu
const RENAMED: Record<string, string> = { PRUMO: 'LORE', Prumo: 'Lore', prumo: 'lore' }

export function renamed(text: string): string {
  return text.replace(NAME, (name) => RENAMED[name] ?? name)
}

export function convert({ root, force }: { root: string; force: boolean }): Converted {
  const config = join(root, '.prumo', 'config.json')

  if (existsSync(join(root, '.lore'))) {
    throw new CliError(
      'already_lore',
      'This project has both .prumo/ and .lore/. Keep the one it follows and move the other aside.',
    )
  }

  if (!existsSync(config)) {
    throw new CliError(
      'invalid_input',
      'This project has a .prumo/ folder without .prumo/config.json, so it cannot be converted.',
    )
  }

  const version = (JSON.parse(readFileSync(config, 'utf8')) as { prumo?: string }).prumo ?? '0.1.0'

  if (version !== PRUMO) {
    throw new CliError(
      'prumo_version',
      `Only a Prumo ${PRUMO} project converts to Lore, and this one was written by Prumo ${version}. Bring it to ${PRUMO} with \`prumo upgrade\` first, then run \`lore init\` again.`,
    )
  }

  const status = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })

  if (status.status !== 0) {
    throw new CliError(
      'not_git',
      'This project is not a Git repository. The conversion renames Prumo in the files Git tracks, so it needs one.',
    )
  }

  if (status.stdout.trim() !== '' && !force) {
    throw new CliError(
      'dirty_tree',
      'This project has uncommitted changes. Commit or stash them first, so the conversion is a change of its own that is easy to review and to undo, or pass --force.',
    )
  }

  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
  // Prumo's upgrade reports go: the project starts again at Lore 1.0.0, and Git keeps them.
  const upgrades = join(root, '.prumo', 'upgrades')
  const removedUpgrades = existsSync(upgrades)

  rmSync(upgrades, { recursive: true, force: true })
  renameSync(join(root, '.prumo'), join(root, '.lore'))

  const changed: string[] = []

  for (const file of tracked.map((path) => path.replace(/^\.prumo\//, '.lore/'))) {
    const path = join(root, file)

    // Only a plain file: a submodule is a folder, and a link points at a file it may not own.
    if (lstatSync(path, { throwIfNoEntry: false })?.isFile() !== true) {
      continue
    }

    const bytes = readFileSync(path)

    // A file with a NUL byte is binary, and keeps its bytes.
    if (bytes.includes(0)) {
      continue
    }

    const text = bytes.toString('utf8')
    const next = renamed(text)

    if (next !== text) {
      writeFileSync(path, next)
      changed.push(file)
    }
  }

  return { from: PRUMO, to: PRUMO, changed, removedUpgrades }
}

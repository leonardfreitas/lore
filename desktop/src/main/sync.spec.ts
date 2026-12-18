// Against the real engine, syncing a real project from a real tag. Lore starts at 1.0.0, so there is no older
// version yet: a clone of this repository tagged with this version stands in for Lore's clone, and the engine runs from
// a copy of the files the Desktop embeds, whose manifest names a later version and that clone.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { setRoot } from '../../../engine/src/root.ts'
import { cliVersion } from '../../../engine/src/version.ts'
import { Projects } from './projects.ts'
import { syncProjectAt, syncPrompt } from './sync.ts'

const repository = join(import.meta.dirname, '..', '..', '..')
const OLDER = cliVersion()
const LATER = `${Number(OLDER.split('.')[0]) + 1}.0.0`

let work = ''
let projects: Projects
let root = ''

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'lore-desktop-sync-'))
  // The sync commits as the person running it, whom a test machine's Git may not know.
  Object.assign(process.env, {
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@t',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@t',
  })

  const clone = join(work, 'clone')
  execFileSync('git', ['clone', '--quiet', repository, clone])
  // Forced: once this version is released, the clone already holds its tag, on another commit than HEAD.
  execFileSync('git', ['tag', '--force', `v${OLDER}`], { cwd: clone })

  const embedded = join(work, 'embedded')
  cpSync(join(import.meta.dirname, '..', '..', 'resources', 'lore'), embedded, { recursive: true })
  writeFileSync(
    join(embedded, 'package.json'),
    `${JSON.stringify({ name: 'lore', version: LATER, clone, private: true }, null, 2)}\n`,
  )
  setRoot(embedded)
}, 120_000)

afterAll(() => {
  setRoot()
  rmSync(work, { recursive: true, force: true })
})

// A project this version writes, through the CLI, which runs from the repository and so at this version.
beforeEach(() => {
  projects = new Projects(join(mkdtempSync(join(work, 'store-')), 'projects.json'))
  const parent = mkdtempSync(join(work, 'project-'))
  const made = spawnSync(
    process.execPath,
    [
      join(repository, 'cli', 'src', 'cli.ts'),
      'new',
      'shop',
      '--types',
      'web',
      '--alone',
      '--single-tenant',
      '--single-language',
      '--languages',
      'en',
      '--skip-install',
      '--json',
    ],
    { cwd: parent, encoding: 'utf8' },
  )

  expect(made.status).toBe(0)
  root = join(parent, 'shop')
  execFileSync('git', ['add', '-A'], { cwd: root })
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x'], {
    cwd: root,
  })
}, 60_000)

test('syncs a project from its tag on a branch, reads it again on its new version, and keeps the prompt', async () => {
  expect(syncPrompt(root)).toBeUndefined()

  const result = await syncProjectAt(root, projects)

  expect(result).toMatchObject({ ok: true })
  if (!result.ok) return

  expect(result.synced).toMatchObject({
    from: OLDER,
    to: LATER,
    upToDate: false,
    adopted: false,
    branch: `lore/sync-${LATER}`,
  })
  expect(result.project.config?.lore).toBe(LATER)
  expect(result.project.synced).toBe(true)
  expect(existsSync(join(root, '.lore', 'sync', 'SYNC.md'))).toBe(true)
  expect(syncPrompt(root)).toBe(result.synced.prompt)
}, 180_000)

test('uncommitted changes come back as dirty_tree, with nothing written', async () => {
  appendFileSync(join(root, 'README.md'), 'Work in progress.\n')

  expect(await syncProjectAt(root, projects)).toMatchObject({ ok: false, code: 'dirty_tree' })
  expect(existsSync(join(root, '.lore', 'sync'))).toBe(false)
})

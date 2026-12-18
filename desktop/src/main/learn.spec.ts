import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { setRoot } from '../../../engine/src/root.ts'
import { learnFromProjects } from './learn.ts'
import { Projects } from './projects.ts'

// The engine is pointed at a clone of its own, so learned.json never lands in this repository.
let clone = ''
let store = ''

beforeEach(() => {
  clone = mkdtempSync(join(tmpdir(), 'lore-desktop-clone-'))
  writeFileSync(join(clone, 'package.json'), JSON.stringify({ name: 'lore', version: '1.0.0' }))
  // A clone is a Git repository: without one, the engine would look for the installer's.
  execFileSync('git', ['init', '-q'], { cwd: clone })
  setRoot(clone)
  store = join(mkdtempSync(join(tmpdir(), 'lore-desktop-store-')), 'projects.json')
})

afterEach(() => {
  setRoot()
  rmSync(clone, { recursive: true, force: true })
})

/** A project the list accepts, with a rule in .context/, committed when `git` is true. */
function project(name: string, git: boolean): string {
  const path = mkdtempSync(join(tmpdir(), `lore-desktop-${name}-`))

  mkdirSync(join(path, '.lore'))
  mkdirSync(join(path, '.context'))
  writeFileSync(join(path, 'package.json'), JSON.stringify({ name }))
  writeFileSync(
    join(path, '.lore', 'config.json'),
    JSON.stringify({
      types: ['api'],
      architecture: 'alone',
      multiTenant: false,
      multiLanguage: false,
      languages: ['en'],
      mcp: false,
      email: false,
      social: [],
    }),
  )
  writeFileSync(join(path, '.context', 'INDEX.md'), '# Project rules\n')

  if (git) {
    const run = (args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: path })
    run(['init', '-q'])
    run(['add', '-A'])
    run(['commit', '-qm', 'x'])
  }

  return path
}

test('learns from every project in the list, skipping one without Git and one whose folder is gone', () => {
  const projects = new Projects(store)
  const billing = project('billing', true)
  const loose = project('loose', false)
  const gone = project('gone', true)

  for (const path of [billing, loose, gone]) projects.add(path)
  rmSync(gone, { recursive: true, force: true })

  const result = learnFromProjects(projects)

  expect(result.ok).toBe(true)
  if (!result.ok) return
  expect(result.learned.lessons.map((lesson) => lesson.name)).toEqual(['billing'])
  expect(result.learned.warnings).toEqual([expect.stringContaining('not a Git repository')])
  expect(result.learned.prompt).toContain(`This session is in Lore's clone, ${clone}`)
  expect(Object.keys(JSON.parse(readFileSync(join(clone, 'learned.json'), 'utf8')))).toEqual([
    'billing',
  ])
})

test('says nothing is new on a second run', () => {
  const projects = new Projects(store)

  projects.add(project('billing', true))
  learnFromProjects(projects)
  const result = learnFromProjects(projects)

  expect(result).toMatchObject({ ok: true, learned: { lessons: [] } })
  expect(result.ok && result.learned.prompt).toBeUndefined()
})

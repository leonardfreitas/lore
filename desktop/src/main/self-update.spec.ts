// Against real repositories made for the test: an origin with release tags, and clones of it as an install and as a
// working copy.
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { checkLoreUpdate } from './self-update.ts'

const git = (path: string, ...args: string[]) =>
  execFileSync('git', ['-C', path, ...args], { stdio: 'ignore' })

// An origin with releases 1.0.0 and 1.4.0, and a tag that is not a release.
function origin(): string {
  const path = mkdtempSync(join(tmpdir(), 'lore-desktop-origin-'))

  git(path, 'init', '-b', 'main')
  for (const tag of ['v1.0.0', 'v1.4.0', 'nightly']) {
    git(path, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '--allow-empty', '-m', tag)
    git(path, 'tag', tag)
  }

  return path
}

function clone(from: string, at?: string): string {
  const path = join(mkdtempSync(join(tmpdir(), 'lore-desktop-clone-')), 'lore')

  execFileSync('git', ['clone', '--quiet', from, path], { stdio: 'ignore' })
  if (at !== undefined) git(path, 'checkout', '--quiet', '--detach', at)

  return path
}

test('an install behind the latest release is offered it', async () => {
  const install = clone(origin(), 'v1.0.0')

  expect(await checkLoreUpdate(install, '1.0.0')).toEqual({
    state: 'available',
    version: '1.0.0',
    latest: '1.4.0',
  })
})

test('an install at the latest release is current', async () => {
  const install = clone(origin(), 'v1.4.0')

  expect(await checkLoreUpdate(install, '1.4.0')).toEqual({ state: 'current', version: '1.4.0' })
})

test('a working copy on a branch is updated with git, not offered a button', async () => {
  const working = clone(origin())

  expect(await checkLoreUpdate(working, '1.0.0')).toEqual({
    state: 'development',
    version: '1.0.0',
    clone: working,
  })
})

test('a clone that is gone, or an origin that does not answer, is unreachable', async () => {
  const install = clone(origin(), 'v1.0.0')
  git(install, 'remote', 'set-url', 'origin', join(tmpdir(), 'lore-no-such-origin'))

  expect(await checkLoreUpdate(install, '1.0.0')).toEqual({
    state: 'unreachable',
    version: '1.0.0',
  })
  expect(await checkLoreUpdate(join(tmpdir(), 'lore-no-such-clone'), '1.0.0')).toEqual({
    state: 'unreachable',
    version: '1.0.0',
  })
})

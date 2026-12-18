import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { assetsFor } from '../../engine/src/assets.ts'
import { loreRoot, setRoot } from '../../engine/src/root.ts'
import { cliVersion } from '../../engine/src/version.ts'

describe('Lore’s root', () => {
  afterEach(() => setRoot())

  it('is the repository two levels above the engine’s sources, unless a caller names another', async () => {
    const repository = join(import.meta.dirname, '..', '..')
    expect(loreRoot()).toBe(repository)

    const other = await mkdtemp(join(tmpdir(), 'lore-root-'))
    await writeFile(join(other, 'package.json'), JSON.stringify({ version: '9.9.9' }))
    setRoot(other)

    expect(loreRoot()).toBe(other)
    expect(cliVersion()).toBe('9.9.9')
    expect(assetsFor().templates).toBe(join(other, 'templates'))

    await rm(other, { recursive: true, force: true })
  })

  it('holds the templates, the knowledge base and the release notes', () => {
    expect(assetsFor('/repo')).toEqual({
      templates: join('/repo', 'templates'),
      knowledge: join('/repo', '.lore-templates'),
      notes: join('/repo', 'docs', 'upgrading.md'),
    })
  })
})

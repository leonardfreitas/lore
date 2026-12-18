import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renamed } from '../../engine/src/convert.ts'

const cli = resolve(import.meta.dirname, '../src/cli.ts')

function lore(args: string[], cwd: string) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' })

  return JSON.parse(result.stdout.trim())
}

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    encoding: 'utf8',
  })
}

function commit(cwd: string) {
  git(['add', '-A'], cwd)
  git(['commit', '-qm', 'x'], cwd)
}

// Every file Git tracks, by path, with its text.
function tracked(root: string): Map<string, string> {
  git(['add', '-A'], root)

  return new Map(
    git(['ls-files', '-z'], root)
      .split('\0')
      .filter(Boolean)
      .map((path) => [path, readFileSync(join(root, path), 'utf8')]),
  )
}

// Prumo 1.0.0 generated what Lore 1.0.0 does but for the name, so a Lore project given the old name back is one.
function asPrumo(root: string) {
  for (const path of tracked(root).keys()) {
    const file = join(root, path)
    const bytes = readFileSync(file)

    if (bytes.includes(0)) {
      continue
    }

    const text = bytes.toString('utf8')
    const old = text.replace(
      /(?<!\p{L})(LORE|Lore|lore)/gu,
      (name) => ({ LORE: 'PRUMO', Lore: 'Prumo', lore: 'prumo' })[name] ?? name,
    )

    if (old !== text) {
      writeFileSync(file, old)
    }
  }

  renameSync(join(root, '.lore'), join(root, '.prumo'))
}

const FLAGS = [
  '--types',
  'api,web',
  '--monorepo',
  '--single-tenant',
  '--single-language',
  '--languages',
  'en',
  '--no-mcp',
  '--sign-in',
  'password',
  '--no-email',
  '--no-social',
  '--skip-install',
]

describe('lore init of a Prumo project', () => {
  let parent: string
  let root: string
  let generated: Map<string, string>

  beforeEach(async () => {
    parent = await mkdtemp(join(tmpdir(), 'lore-convert-'))
    root = join(parent, 'shop')
    expect(lore(['new', 'shop', ...FLAGS], parent).ok).toBe(true)
    // Written by this CLI and said to be 1.0.0, the one Prumo version that converts: what the test proves is the
    // renaming, file by file. That Prumo 1.0.0 generated Lore 1.0.0 was checked against a real one when it was built.
    const config = join(root, '.lore', 'config.json')
    writeFileSync(
      config,
      `${JSON.stringify({ ...JSON.parse(readFileSync(config, 'utf8')), lore: '1.0.0' }, null, 2)}\n`,
    )
    commit(root)
    generated = tracked(root)
    asPrumo(root)
    commit(root)
  })

  afterEach(async () => {
    await rm(parent, { recursive: true, force: true })
  })

  it('turns a Prumo 1.0.0 project into the Lore project its answers generate, and drops its upgrade reports', async () => {
    expect(readFileSync(join(root, 'scripts', 'ports.mjs'), 'utf8')).toContain("'.prumo'")
    await mkdir(join(root, '.prumo', 'upgrades', '0.10.0-1.0.0'), { recursive: true })
    await writeFile(join(root, '.prumo', 'upgrades', '0.10.0-1.0.0', 'UPGRADE.md'), '# Prumo\n')
    commit(root)

    const result = lore(['init'], root)

    expect(result).toMatchObject({
      ok: true,
      data: { from: '1.0.0', to: '1.0.0', removedUpgrades: true },
    })
    expect(result.data.changed).toContain('.lore/config.json')
    expect(result.data.changed).toContain('scripts/ports.mjs')
    expect(existsSync(join(root, '.prumo'))).toBe(false)
    expect(tracked(root)).toEqual(generated)
  })

  it('refuses a Prumo project before 1.0.0, and changes nothing', async () => {
    const config = join(root, '.prumo', 'config.json')
    writeFileSync(
      config,
      readFileSync(config, 'utf8').replace('"prumo": "1.0.0"', '"prumo": "0.10.0"'),
    )
    commit(root)

    expect(lore(['init'], root)).toMatchObject({ ok: false, error: { code: 'prumo_version' } })
    expect(existsSync(join(root, '.prumo', 'config.json'))).toBe(true)
    expect(existsSync(join(root, '.lore'))).toBe(false)
  })

  it('refuses uncommitted changes unless forced', async () => {
    await writeFile(join(root, 'README.md'), 'Work in progress, by prumo.\n')

    expect(lore(['init'], root)).toMatchObject({ ok: false, error: { code: 'dirty_tree' } })
    expect(lore(['init', '--force'], root)).toMatchObject({ ok: true })
    expect(readFileSync(join(root, 'README.md'), 'utf8')).toBe('Work in progress, by lore.\n')
  })
})

describe('the rename', () => {
  it('changes the name in each of its spellings, and leaves a word that only holds it', () => {
    expect(renamed('Prumo writes .prumo/ and reads PRUMO_DB_PORT.')).toBe(
      'Lore writes .lore/ and reads LORE_DB_PORT.',
    )
    expect(renamed('PrumoJob, prumo:end-social, `prumo new`')).toBe(
      'LoreJob, lore:end-social, `lore new`',
    )
    expect(renamed('O aprumo do Aprumo, e o prumo.')).toBe('O aprumo do Aprumo, e o lore.')
  })
})

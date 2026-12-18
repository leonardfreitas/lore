import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assetsFor } from '../../engine/src/assets.ts'
import { initCompany } from '../../engine/src/company.ts'
import { setRoot } from '../../engine/src/root.ts'
import { checkSums } from '../../engine/src/sums.ts'
import {
  compareVersions,
  flagsFor,
  formatLike,
  fromRelease,
  lastSyncPrompt,
  notesBetween,
  type OldReference,
  syncProject,
} from '../../engine/src/sync.ts'
import { cliVersion } from '../../engine/src/version.ts'

const cli = resolve(import.meta.dirname, '../src/cli.ts')
const assets = assetsFor()

// Lore starts at 1.0.0, so there is no older version to sync from. The CLI writes the projects at its own version,
// and the engine these tests call is pointed at a root that names a later one.
const OLDER = cliVersion()
const LATER = `${Number(OLDER.split('.')[0]) + 1}.0.0`
let later = ''

beforeAll(async () => {
  // A sync commits as the person running it, whom a test machine's Git may not know.
  Object.assign(process.env, {
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@t',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@t',
  })
  later = await mkdtemp(join(tmpdir(), 'lore-later-'))
  await writeFile(join(later, 'package.json'), JSON.stringify({ name: 'lore', version: LATER }))
  setRoot(later)
})

afterAll(async () => {
  setRoot()
  await rm(later, { recursive: true, force: true })
})

function lore(args: string[], cwd: string) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' })

  return JSON.parse(result.stdout.trim())
}

function commit(cwd: string) {
  execFileSync('git', ['add', '-A'], { cwd })
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x'], { cwd })
}

function branchOf(cwd: string): string {
  return execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8' }).trim()
}

const FLAGS = [
  '--types',
  'web',
  '--alone',
  '--single-tenant',
  '--single-language',
  '--languages',
  'en',
]

async function writtenBy(root: string, version: string) {
  const path = join(root, '.lore', 'config.json')
  const config = JSON.parse(await readFile(path, 'utf8'))

  await writeFile(path, `${JSON.stringify({ ...config, lore: version }, null, 2)}\n`)
}

// The "older" version is this CLI, with one line of the README written otherwise: the code that changed.
const olderReference: OldReference = async (_version, args, cwd) => {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' })

  if (result.status !== 0) throw new Error(result.stdout)

  if (args[0] === 'new') {
    const readme = join(cwd, args[1] as string, 'README.md')
    execFileSync('node', [
      '-e',
      `require('fs').appendFileSync(${JSON.stringify(readme)}, 'Old line.\\n')`,
    ])
  }
}

describe('versions and flags', () => {
  it('compares versions number by number', () => {
    expect(compareVersions('0.10.0', '0.9.2')).toBe(1)
    expect(compareVersions('0.1.0', '0.1.0')).toBe(0)
    expect(compareVersions('0.8.2', '0.11.0')).toBe(-1)
  })

  it("asks the project's version every answer its config holds, and none it does not", () => {
    // A field a later release added is absent from an older config, and its flag is left out.
    expect(
      flagsFor({
        types: ['api', 'web'],
        apps: [
          { name: 'api', type: 'api' },
          { name: 'web', type: 'web', framework: 'vite' },
        ],
        architecture: 'monorepo',
        multiTenant: false,
      }),
    ).toEqual(['--types', 'api,web:vite', '--monorepo', '--single-tenant'])

    expect(
      flagsFor({
        types: ['api', 'web'],
        apps: [
          { name: 'api', type: 'api' },
          { name: 'shop', type: 'web', framework: 'next' },
        ],
        architecture: 'monorepo',
        multiTenant: true,
        mcp: true,
        email: false,
        social: [],
        signIn: ['email-code'],
        multiLanguage: true,
        languages: ['pt-BR', 'en'],
      }),
    ).toEqual([
      '--types',
      'api',
      '--app',
      'shop=web:next',
      '--monorepo',
      '--multi-tenant',
      '--multi-language',
      '--languages',
      'pt-BR,en',
      '--mcp',
      '--sign-in',
      'email-code',
      '--no-social',
    ])
  })

  it('quotes what each release after the project changed, up to this one', () => {
    const text =
      '# Upgrading\n\n## The method\n\nx\n\n## What changed, release by release\n\n### 0.11.0\n\nEleven.\n\n### 0.10.0\n\nTen.\n\n### 0.9.0\n\nNine.\n'

    expect(notesBetween(text, '0.9.0', '0.11.0')).toBe(
      '### 0.11.0\n\nEleven.\n\n### 0.10.0\n\nTen.',
    )
    expect(notesBetween(text, '0.10.0', '0.10.0')).toBe('')
  })
})

describe('lore sync', () => {
  let parent: string
  let root: string

  beforeEach(async () => {
    parent = await mkdtemp(join(tmpdir(), 'lore-sync-'))
    root = join(parent, 'shop')
    expect(lore(['new', 'shop', ...FLAGS, '--skip-install'], parent).ok).toBe(true)
    commit(root)
  })

  afterEach(async () => {
    await rm(parent, { recursive: true, force: true })
  })

  it('says a project on this version is up to date, and changes nothing', async () => {
    await writtenBy(root, LATER)
    commit(root)

    const result = await syncProject({ ...assets, cwd: root, childOutput: 'stderr' })

    expect(result).toMatchObject({ upToDate: true, from: LATER, to: LATER })
    expect(existsSync(join(root, '.lore', 'sync'))).toBe(false)
    expect(branchOf(root)).not.toContain('lore/sync')
  })

  it('renews .lore/, keeps what the team changed in the report, writes the code that changed as a patch, and commits it all on a branch', async () => {
    await appendFile(join(root, '.lore', 'defaults', 'core', 'git.md'), '\nOur own line.\n')
    // An earlier upgrade's report leaves with the old .lore/: Git keeps it.
    await mkdir(join(root, '.lore', 'upgrades', '1.0.0-1.1.0'), { recursive: true })
    await writeFile(join(root, '.lore', 'upgrades', '1.0.0-1.1.0', 'UPGRADE.md'), '# Old\n')
    commit(root)

    const result = await syncProject({
      ...assets,
      cwd: root,
      childOutput: 'stderr',
      oldReference: olderReference,
    })
    const folder = join(root, '.lore', 'sync')

    expect(result).toMatchObject({
      upToDate: false,
      from: OLDER,
      to: LATER,
      adopted: false,
      branch: `lore/sync-${LATER}`,
      code: ['README.md'],
    })
    expect(result.teamEdits).toEqual(['.lore/defaults/core/git.md'])
    // The team's line is in the report, and the document is this version's again.
    expect(await readFile(join(folder, 'SYNC.md'), 'utf8')).toContain('+Our own line.')
    expect(await readFile(join(root, '.lore', 'defaults', 'core', 'git.md'), 'utf8')).not.toContain(
      'Our own line.',
    )
    expect(await readFile(join(folder, 'code.patch'), 'utf8')).toContain('-Old line.')
    expect(existsSync(join(root, '.lore', 'upgrades'))).toBe(false)
    expect(checkSums(join(root, '.lore'), 'project')).toEqual([])
    expect(JSON.parse(await readFile(join(root, '.lore', 'config.json'), 'utf8')).lore).toBe(LATER)
    expect(result.prompt).toContain('.lore/sync/code.patch')
    expect(result.prompt).toContain('Compare the rules in .context/ with the new .lore/')
    expect(lastSyncPrompt(root)).toBe(result.prompt)

    // One commit, on the branch, as the person, with nothing left over.
    expect(branchOf(root)).toBe(`lore/sync-${LATER}`)
    expect(execFileSync('git', ['log', '-1', '--format=%s'], { cwd: root, encoding: 'utf8' })).toBe(
      `Sync with Lore ${LATER}\n`,
    )
    expect(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })).toBe('')

    // The patch is the old reference's README to this one's, and the project's README is the old one.
    await appendFile(join(root, 'README.md'), 'Old line.\n')
    execFileSync('git', ['apply', '--check', join(folder, 'code.patch')], { cwd: root })
    execFileSync('git', ['checkout', '--quiet', '--', 'README.md'], { cwd: root })

    // Once synced, it is up to date.
    expect((await syncProject({ ...assets, cwd: root })).upToDate).toBe(true)
  })

  it('refuses uncommitted changes, a branch an earlier sync left, and a folder outside Git', async () => {
    await appendFile(join(root, 'README.md'), 'Work in progress.\n')

    await expect(
      syncProject({ ...assets, cwd: root, oldReference: olderReference }),
    ).rejects.toMatchObject({ code: 'dirty_tree' })

    execFileSync('git', ['checkout', '--quiet', '--', 'README.md'], { cwd: root })
    execFileSync('git', ['branch', `lore/sync-${LATER}`], { cwd: root })

    await expect(
      syncProject({ ...assets, cwd: root, oldReference: olderReference }),
    ).rejects.toMatchObject({ code: 'branch_exists' })

    await rm(join(root, '.git'), { recursive: true, force: true })

    await expect(
      syncProject({ ...assets, cwd: root, oldReference: olderReference }),
    ).rejects.toMatchObject({ code: 'not_git' })
  })

  it('refuses a project written before Lore 1.0.0, which only Prumo wrote', async () => {
    await writtenBy(root, '0.10.0')
    commit(root)

    await expect(syncProject({ ...assets, cwd: root })).rejects.toMatchObject({
      code: 'too_old',
    })
  })

  it('refuses a project newer than this CLI', async () => {
    await writtenBy(root, '99.0.0')
    commit(root)

    await expect(syncProject({ ...assets, cwd: root })).rejects.toMatchObject({
      code: 'project_newer',
    })
  })
})

describe("lore sync of a project of a company's, across versions of Lore", () => {
  let parent: string
  const before = process.env.LORE_COMPANIES

  beforeEach(async () => {
    parent = await mkdtemp(join(tmpdir(), 'lore-sync-company-'))
    process.env.LORE_COMPANIES = join(parent, 'home')
  })

  afterEach(async () => {
    if (before === undefined) delete process.env.LORE_COMPANIES
    else process.env.LORE_COMPANIES = before
    await rm(parent, { recursive: true, force: true })
  })

  it("rebuilds what the project was given from the commit it followed, and moves both the rules and Lore's version", async () => {
    // The company, made at the older version, and a project of it.
    const work = join(parent, 'acme')
    const remote = join(parent, 'acme.git')
    setRoot()
    await initCompany({ knowledge: assets.knowledge as string, target: work, name: 'Acme' })
    setRoot(later)
    commit(work)
    execFileSync('git', ['clone', '--quiet', '--bare', work, remote])
    const started = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: work,
      encoding: 'utf8',
    }).trim()

    expect(lore(['new', 'shop', ...FLAGS, '--company', remote, '--skip-install'], parent).ok).toBe(
      true,
    )
    const root = join(parent, 'shop')
    commit(root)

    // The company brings its rules to the later version, and decides something of its own.
    const config = join(work, '.lore', 'config.json')
    await writeFile(
      config,
      JSON.stringify({ ...JSON.parse(await readFile(config, 'utf8')), lore: LATER }),
    )
    await mkdir(join(work, '.lore', 'company', 'defaults', 'core'), { recursive: true })
    await writeFile(join(work, '.lore', 'company', 'defaults', 'core', 'git.md'), '# Git at Acme\n')
    commit(work)
    execFileSync('git', ['push', '--quiet', remote, 'HEAD:main'], { cwd: work })
    const latest = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: work,
      encoding: 'utf8',
    }).trim()

    const result = await syncProject({
      ...assets,
      cwd: root,
      childOutput: 'stderr',
      oldReference: olderReference,
    })

    expect(result).toMatchObject({
      from: OLDER,
      to: LATER,
      company: { name: 'Acme', from: started, to: latest },
      branch: `lore/sync-${latest.slice(0, 7)}`,
      code: ['README.md'],
      teamEdits: [],
    })
    expect(result.context).toContain('A\t.lore/company/defaults/core/git.md')
    expect(existsSync(join(root, '.lore', 'defaults', 'core', 'git.md'))).toBe(false)
    expect(JSON.parse(await readFile(join(root, '.lore', 'config.json'), 'utf8'))).toMatchObject({
      lore: LATER,
      company: { repository: remote, revision: latest },
    })
  })
})

describe('formatLike', () => {
  // The repository's own Biome stands in for a project's installed one.
  const biome = resolve(import.meta.dirname, '../../node_modules/.bin/biome')

  // Windows installs a biome.cmd beside it, which a link to the script would not stand in for.
  it.skipIf(process.platform === 'win32')(
    "formats a reference with the project's Biome, as lore new formats the project",
    async () => {
      const project = await mkdtemp(join(tmpdir(), 'lore-project-'))
      const tree = await mkdtemp(join(tmpdir(), 'lore-reference-'))

      try {
        await mkdir(join(project, 'node_modules', '.bin'), { recursive: true })
        await symlink(biome, join(project, 'node_modules', '.bin', 'biome'))
        await writeFile(join(tree, 'biome.json'), '{}\n')
        await writeFile(join(tree, 'a.ts'), 'export const a  =  1\n\n\n')

        await formatLike(project, tree)

        expect(await readFile(join(tree, 'a.ts'), 'utf8')).toBe('export const a = 1;\n')
      } finally {
        await rm(project, { recursive: true, force: true })
        await rm(tree, { recursive: true, force: true })
      }
    },
  )

  it('leaves a reference as it is for a project that was never installed', async () => {
    const project = await mkdtemp(join(tmpdir(), 'lore-project-'))
    const tree = await mkdtemp(join(tmpdir(), 'lore-reference-'))

    try {
      await writeFile(join(tree, 'a.ts'), 'export const a  =  1\n')

      await formatLike(project, tree)

      expect(await readFile(join(tree, 'a.ts'), 'utf8')).toBe('export const a  =  1\n')
    } finally {
      await rm(project, { recursive: true, force: true })
      await rm(tree, { recursive: true, force: true })
    }
  })
})

describe('fromRelease', () => {
  it("refuses a version from before npm without Lore's clone, which holds its tag", async () => {
    const before = process.env.LORE_HOME
    const cwd = await mkdtemp(join(tmpdir(), 'lore-reference-'))

    // The engine's root is a folder without Git, and the installer's clone one that does not exist.
    process.env.LORE_HOME = join(cwd, 'no-installer')

    try {
      await expect(fromRelease('1.4.0', ['new', 'shop'], cwd)).rejects.toMatchObject({
        code: 'reference_failed',
        message: expect.stringContaining('came before Lore was on npm'),
      })
    } finally {
      if (before === undefined) delete process.env.LORE_HOME
      else process.env.LORE_HOME = before
      await rm(cwd, { recursive: true, force: true })
    }
  })
})

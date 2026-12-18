import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { learn, RECORD } from '../../engine/src/learn.ts'
import { setRoot } from '../../engine/src/root.ts'

const cli = resolve(import.meta.dirname, '../src/cli.ts')

// The engine is pointed at a clone of its own, so the record these tests write never lands in this repository.
let clone = ''
let projects = ''

beforeEach(async () => {
  clone = await mkdtemp(join(tmpdir(), 'lore-clone-'))
  projects = await mkdtemp(join(tmpdir(), 'lore-projects-'))
  await writeFile(join(clone, 'package.json'), JSON.stringify({ name: 'lore', version: '1.0.0' }))
  // A clone is a Git repository: without one, the engine would look for the installer's.
  git(clone, ['init', '-q'])
  setRoot(clone)
})

afterEach(async () => {
  setRoot()
  await rm(clone, { recursive: true, force: true })
  await rm(projects, { recursive: true, force: true })
})

function git(cwd: string, args: string[]) {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    encoding: 'utf8',
  }).trim()
}

function commit(cwd: string): string {
  git(cwd, ['add', '-A'])
  git(cwd, ['commit', '-qm', 'x'])

  return git(cwd, ['rev-parse', 'HEAD'])
}

// The least a Lore project needs for `learn`: its config, its name and a committed .context/.
async function project(folder: string, name: string): Promise<string> {
  const root = join(projects, folder)

  await mkdir(join(root, '.lore'), { recursive: true })
  await mkdir(join(root, '.context', 'billing'), { recursive: true })
  await writeFile(join(root, 'package.json'), JSON.stringify({ name }))
  await writeFile(join(root, '.lore', 'config.json'), JSON.stringify({ lore: '1.0.0' }))
  await writeFile(join(root, '.context', 'INDEX.md'), '# Project rules\n')
  git(root, ['init', '-q'])
  commit(root)

  return root
}

async function record(): Promise<Record<string, string>> {
  return JSON.parse(await readFile(join(clone, RECORD), 'utf8'))
}

describe('lore learn', () => {
  it("reads a project's whole .context/ the first time, from Git's empty tree, and records its commit", async () => {
    const root = await project('billing', '@acme/billing')
    const head = git(root, ['rev-parse', 'HEAD'])

    const learned = learn({ paths: [root] })

    expect(learned.lessons).toEqual([{ name: 'billing', path: root, from: null, to: head }])
    expect(await record()).toEqual({ billing: head })
    expect(learned.prompt).toContain(`This session is in Lore's clone, ${clone}`)
    expect(learned.prompt).toContain(
      `- billing: \`git -C "${root}" diff 4b825dc642cb6eb9a060e54bf8d69288fbee4904 ${head} -- .context/\`, its first \`lore learn\``,
    )
  })

  it('reads only what changed since the recorded commit, and nothing when .context/ did not change', async () => {
    const root = await project('billing', 'billing')
    const first = learn({ paths: [root] }).lessons[0]?.to

    await writeFile(join(root, 'README.md'), 'Not a rule.\n')
    commit(root)

    const unchanged = learn({ paths: [root] })

    expect(unchanged.lessons).toEqual([])
    expect(unchanged.prompt).toBeUndefined()
    expect(await record()).toEqual({ billing: first })

    await writeFile(join(root, '.context', 'billing', 'invoices.md'), '# Invoices\n')
    const second = commit(root)
    const learned = learn({ paths: [root] })

    expect(learned.lessons).toEqual([{ name: 'billing', path: root, from: first, to: second }])
    expect(learned.prompt).toContain(`diff ${first} ${second} -- .context/\`\n`)
    expect(await record()).toEqual({ billing: second })
  })

  it('reads several projects at once, leaves out the ones with nothing new, and keeps every line of the record', async () => {
    const billing = await project('billing', 'billing')
    const shop = await project('shop', 'shop')

    learn({ paths: [billing, shop] })
    await writeFile(join(shop, '.context', 'billing', 'refunds.md'), '# Refunds\n')
    const shopHead = commit(shop)

    const learned = learn({ paths: [billing, shop] })

    expect(learned.lessons.map((lesson) => lesson.name)).toEqual(['shop'])
    expect(learned.prompt).toContain('Lore is learning from one project.')
    expect(Object.keys(await record())).toEqual(['billing', 'shop'])
    expect((await record()).shop).toBe(shopHead)
  })

  it('reads everything again, with a warning, when the recorded commit left the history', async () => {
    const root = await project('billing', 'billing')

    await writeFile(join(clone, RECORD), JSON.stringify({ billing: 'f'.repeat(40) }))
    const learned = learn({ paths: [root] })

    expect(learned.lessons[0]?.from).toBeNull()
    expect(learned.warnings).toEqual([
      expect.stringContaining(
        'is no longer in its history, so every rule in its .context/ is read again',
      ),
    ])
  })

  it('refuses a folder that is not a Lore project, one without Git, and two projects of one name', async () => {
    const root = await project('billing', 'billing')
    const twin = await project('twin', 'billing')
    const bare = join(projects, 'bare')

    await mkdir(join(bare, '.lore'), { recursive: true })
    await writeFile(join(bare, '.lore', 'config.json'), '{}')

    expect(() => learn({ paths: [projects] })).toThrow(
      expect.objectContaining({ code: 'invalid_input' }),
    )
    expect(() => learn({ paths: [bare] })).toThrow(expect.objectContaining({ code: 'not_git' }))
    expect(() => learn({ paths: [root, twin] })).toThrow(
      expect.objectContaining({ code: 'invalid_input' }),
    )
    expect(existsSync(join(clone, RECORD))).toBe(false)
  })

  it('skips a project it cannot read when asked to, with a warning, and reads the others', async () => {
    const root = await project('billing', 'billing')
    const bare = join(projects, 'bare')

    await mkdir(join(bare, '.lore'), { recursive: true })
    await writeFile(join(bare, '.lore', 'config.json'), '{}')

    const learned = learn({ paths: [bare, root], skipUnreadable: true })

    expect(learned.lessons.map((lesson) => lesson.name)).toEqual(['billing'])
    expect(learned.warnings).toEqual([
      expect.stringMatching(/^Skipped .*bare: .*not a Git repository/),
    ])
    expect(Object.keys(await record())).toEqual(['billing'])
  })

  it("refuses without Lore's clone, as the npm package alone runs it", async () => {
    const root = await project('billing', 'billing')
    const before = process.env.LORE_HOME

    await rm(join(clone, '.git'), { recursive: true, force: true })
    // An installer's clone that does not exist, so this machine's own is never found.
    process.env.LORE_HOME = join(projects, 'no-installer')

    try {
      expect(() => learn({ paths: [root] })).toThrow(
        expect.objectContaining({ code: 'needs_clone' }),
      )
    } finally {
      if (before === undefined) delete process.env.LORE_HOME
      else process.env.LORE_HOME = before
    }

    expect(existsSync(join(clone, RECORD))).toBe(false)
  })

  it('is a command of the CLI', () => {
    const result = spawnSync(process.execPath, [cli, 'learn', projects, '--json'], {
      encoding: 'utf8',
    })

    expect(JSON.parse(result.stdout.trim())).toMatchObject({
      ok: false,
      command: 'learn',
      error: { code: 'invalid_input' },
    })
  })
})

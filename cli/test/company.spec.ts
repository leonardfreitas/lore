import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkCompany } from '../../engine/src/check.ts'
import {
  companiesHome,
  companyFolder,
  defaultCompany,
  initCompany,
  readCompany,
  useCompany,
} from '../../engine/src/company.ts'
import { cliVersion } from '../../engine/src/version.ts'

const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const cli = resolve(import.meta.dirname, '../src/cli.ts')

function git(args: string[], cwd: string): string {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args], {
    cwd,
    encoding: 'utf8',
  })
}

// A company as its people would publish it: written by init, committed, and pushed to a bare repository.
async function publishedCompany(root: string, name = 'Acme'): Promise<string> {
  const work = join(root, 'work')
  const remote = join(root, 'remote.git')

  await initCompany({ knowledge, target: work, name })
  git(['add', '-A'], work)
  git(['commit', '--quiet', '-m', 'Start'], work)
  git(['clone', '--quiet', '--bare', work, remote], root)

  return remote
}

describe('a company', () => {
  let root = ''

  afterEach(async () => {
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  it('is kept beside where Lore is installed, or where LORE_COMPANIES says', () => {
    expect(companiesHome({ HOME: '/h' }, 'linux')).toMatch(/\.local[/\\]share[/\\]lore-companies$/)
    expect(companiesHome({ XDG_DATA_HOME: '/data' }, 'darwin')).toBe(
      join('/data', 'lore-companies'),
    )
    expect(companiesHome({ LOCALAPPDATA: 'C:\\Local' }, 'win32')).toBe(
      join('C:\\Local', 'Lore', 'companies'),
    )
    expect(companiesHome({ LORE_COMPANIES: '/elsewhere' }, 'linux')).toBe(resolve('/elsewhere'))
  })

  it('takes a folder named after its address, whatever form the address has', () => {
    const home = join('/home', 'companies')
    const folder = join(home, 'github.com', 'acme', 'rules')

    expect(companyFolder(home, 'git@github.com:acme/rules.git')).toBe(folder)
    expect(companyFolder(home, 'https://github.com/acme/rules')).toBe(folder)
    expect(companyFolder(home, 'ssh://git@github.com/acme/rules.git')).toBe(folder)
    expect(companyFolder(home, '/srv/../acme/rules.git')).toBe(join(home, 'srv', 'acme', 'rules'))
    expect(() => companyFolder(home, '  ')).toThrow('not a Git address')
  })

  it("starts as a Git repository holding Lore's rules and the company's folders", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-'))
    const target = join(root, 'acme-rules')

    await initCompany({ knowledge, target, name: ' Acme ' })

    expect(await readCompany(target)).toEqual({ lore: cliVersion(), company: 'Acme' })
    expect(existsSync(join(target, '.git'))).toBe(true)
    expect(existsSync(join(target, '.lore/lore/base/api/structure.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/lore/core/context.md'))).toBe(true)
    for (const folder of ['company', 'decisions', 'presets', 'projects', 'templates']) {
      expect(existsSync(join(target, '.lore', folder, 'README.md')), folder).toBe(true)
    }
    expect(await readFile(join(target, 'README.md'), 'utf8')).toContain("# Acme's technical rules")
    // LF in every checkout, so a Windows clone holds the rules as every other one does.
    expect(await readFile(join(target, '.gitattributes'), 'utf8')).toContain('* text=auto eol=lf')

    // Its copy of Lore's rules is summed, for the CI's step and `lore check`, and its own rules are not.
    const sums = await readFile(join(target, '.lore/SHA256SUMS'), 'utf8')
    expect(sums).toMatch(/^[0-9a-f]{64} {2}lore\/base\/api\/structure\.md$/m)
    expect(sums).not.toContain('company/')
    expect(await readFile(join(target, '.github/workflows/lore.yml'), 'utf8')).toContain(
      'find lore -type f',
    )
    expect(checkCompany(target)).toMatchObject({ passed: true, findings: [] })
  })

  it('starts only in an empty folder, and only with a name', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-'))
    await writeFile(join(root, 'notes.md'), 'ours\n')

    await expect(initCompany({ knowledge, target: root, name: 'Acme' })).rejects.toThrow(
      'not empty',
    )
    await expect(initCompany({ knowledge, target: join(root, 'new'), name: '  ' })).rejects.toThrow(
      'needs a name',
    )
    expect(await readFile(join(root, 'notes.md'), 'utf8')).toBe('ours\n')
  })

  it("is cloned by use, made the default, and brought up to its main branch's last commit", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-'))
    const remote = await publishedCompany(root)
    const home = join(root, 'home')

    const first = await useCompany({ address: remote, home })

    expect(first).toMatchObject({ company: 'Acme', address: remote })
    expect(existsSync(join(first.folder, '.lore/lore/base'))).toBe(true)
    expect(await defaultCompany(home)).toBe(remote)

    // A decision merged in the company's repository reaches the clone the next time it is used.
    const work = join(root, 'work')
    await mkdir(join(work, '.lore/decisions'), { recursive: true })
    await writeFile(join(work, '.lore/decisions/2026-12-15-pagination.md'), '# Pagination\n')
    git(['add', '-A'], work)
    git(['commit', '--quiet', '-m', 'Decide pagination'], work)
    git(['push', '--quiet', remote, 'HEAD:main'], work)

    const second = await useCompany({ address: remote, home })

    expect(second.folder).toBe(first.folder)
    expect(second.revision).not.toBe(first.revision)
    expect(second.revision).toBe(git(['rev-parse', 'HEAD'], work).trim())
    expect(existsSync(join(second.folder, '.lore/decisions/2026-12-15-pagination.md'))).toBe(true)
  })

  it("refuses a repository that is not a company's, and keeps no clone of it", async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-'))
    const other = join(root, 'other')
    const home = join(root, 'home')

    await mkdir(other)
    git(['init', '--quiet'], other)
    await writeFile(join(other, 'README.md'), '# Not rules\n')
    git(['add', '-A'], other)
    git(['commit', '--quiet', '-m', 'Start'], other)

    await expect(useCompany({ address: other, home })).rejects.toThrow("not a company's")
    expect(existsSync(companyFolder(home, other))).toBe(false)
    expect(await defaultCompany(home)).toBeUndefined()
  })

  it('is written and used through lore company', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-company-'))
    const env = { ...process.env, LORE_COMPANIES: join(root, 'home') }
    const lore = (args: string[]) =>
      spawnSync(process.execPath, [cli, 'company', ...args, '--json'], {
        cwd: root,
        env,
        encoding: 'utf8',
      })

    const init = lore(['init', 'work', '--name', 'Acme'])

    expect(JSON.parse(init.stdout)).toMatchObject({
      ok: true,
      command: 'company',
      data: { config: { company: 'Acme' } },
    })
    expect(JSON.parse(lore(['init', 'other']).stdout)).toMatchObject({
      ok: false,
      error: { code: 'usage' },
    })

    const work = join(root, 'work')
    git(['add', '-A'], work)
    git(['commit', '--quiet', '-m', 'Start'], work)

    expect(JSON.parse(lore(['use', work]).stdout)).toMatchObject({
      ok: true,
      data: { company: 'Acme', address: work },
    })
  })
})

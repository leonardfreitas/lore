import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { initCompany } from '../../engine/src/company.ts'
import { decisionPrompt, proposeDecision, rulesOf, subjectOf } from '../../engine/src/decide.ts'

const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const cli = resolve(import.meta.dirname, '../src/cli.ts')

function git(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' })
}

const PROPOSAL = {
  title: 'Paginação por cursor',
  decided: 'Every list is paginated by cursor.',
  options: 'Offset, or a cursor.',
  why: 'An offset skips rows that arrive while someone reads.',
  rules: ['defaults/api/pagination.md', '.lore/company/defaults/client/data.md', ''],
}

describe('a proposed decision', () => {
  let root = ''

  afterEach(async () => {
    if (root !== '') await rm(root, { recursive: true, force: true })
    root = ''
  })

  // A company's repository as its people have it: committed, with a name Git knows them by.
  async function company(): Promise<string> {
    root = await mkdtemp(join(tmpdir(), 'lore-decide-'))
    const work = join(root, 'rules')

    await initCompany({ knowledge, target: work, name: 'Acme' })
    git(['config', 'user.name', 'Ana Souza'], work)
    git(['config', 'user.email', 'ana@example.com'], work)
    git(['add', '-A'], work)
    git(['commit', '--quiet', '-m', 'Start'], work)

    return work
  }

  it('names its file after the title, without accents', () => {
    expect(subjectOf('Paginação por cursor!')).toBe('paginacao-por-cursor')
    expect(subjectOf('  ¿?  ')).toBe('')
  })

  it("takes the company's rules alone, under its layers but the base", () => {
    expect(rulesOf([' defaults/api/pagination.md', '.lore/company/libs/zod/api/x.md', ''])).toEqual(
      ['defaults/api/pagination.md', 'libs/zod/api/x.md'],
    )
    expect(() => rulesOf(['base/structure.md'])).toThrow('is not a rule of the company')
    expect(() => rulesOf(['defaults/../base/x.md'])).toThrow('is not a rule of the company')
    expect(() => rulesOf(['defaults/api/pagination.txt'])).toThrow('is not a rule of the company')
  })

  it('is one commit on a branch of its own, as the person, with the prompt for the rules', async () => {
    const work = await company()
    const today = new Date(2026, 11, 17, 12)

    const proposed = await proposeDecision({ root: work, proposal: PROPOSAL, today })

    expect(proposed.branch).toBe('lore/decision-2026-12-17-paginacao-por-cursor')
    expect(proposed.file).toBe('.lore/decisions/2026-12-17-paginacao-por-cursor.md')
    expect(git(['branch', '--show-current'], work).trim()).toBe(proposed.branch)
    expect(git(['log', '-1', '--format=%an|%s'], work).trim()).toBe(
      'Ana Souza|Propose: Paginação por cursor',
    )
    expect(git(['status', '--porcelain'], work)).toBe('')

    const text = await readFile(join(work, proposed.file), 'utf8')
    expect(text).toContain('# Paginação por cursor')
    expect(text).toContain('Proposed by Ana Souza on 2026-12-17.')
    expect(text).toContain('## Why\n\nAn offset skips rows')
    expect(text).toContain(
      '- `.lore/company/defaults/api/pagination.md`\n- `.lore/company/defaults/client/data.md`',
    )
    expect(proposed.prompt).toBe(
      decisionPrompt('Acme', proposed.branch, proposed.file, [
        'defaults/api/pagination.md',
        'defaults/client/data.md',
      ]),
    )
    expect(proposed.prompt).toContain('Never edit .lore/lore/')
    expect(proposed.prompt).toContain('.lore/templates/<template>/')
  })

  it('is proposed by lore decide, from its flags, and refused without a title outside a terminal', async () => {
    const work = await company()
    const decide = (args: string[]) => {
      const result = spawnSync(process.execPath, [cli, 'decide', ...args, '--json'], {
        cwd: join(work, '.lore', 'decisions'),
        encoding: 'utf8',
      })
      return { status: result.status, body: JSON.parse(result.stdout) }
    }

    expect(decide(['--decided', 'Cursors.', '--why', 'Offsets skip rows.'])).toMatchObject({
      status: 1,
      body: { ok: false, error: { code: 'invalid_input', message: 'A decision needs title.' } },
    })

    const proposed = decide([
      '--title',
      'Cursor pagination',
      '--decided',
      'Every list is paginated by cursor.',
      '--options',
      'Offset, or a cursor.',
      '--why',
      'An offset skips rows that arrive while someone reads.',
      '--rules',
      'defaults/api/pagination.md,defaults/client/data.md',
    ])

    expect(proposed).toMatchObject({
      status: 0,
      body: {
        ok: true,
        command: 'decide',
        data: { branch: expect.stringContaining('cursor-pagination') },
      },
    })
    expect(git(['branch', '--show-current'], work).trim()).toBe(proposed.body.data.branch)
    expect(await readFile(join(work, proposed.body.data.file), 'utf8')).toContain(
      '- `.lore/company/defaults/api/pagination.md`\n- `.lore/company/defaults/client/data.md`',
    )
  })

  it('leaves the rules to the assistant when none is named', async () => {
    const work = await company()
    const proposed = await proposeDecision({ root: work, proposal: { ...PROPOSAL, rules: [] } })

    expect(await readFile(join(work, proposed.file), 'utf8')).toContain(
      '_Named in the same pull request._',
    )
    expect(proposed.prompt).toContain("list them in the decision's last section")
  })

  it('refuses a folder that is no company, uncommitted changes, an empty answer and a branch taken', async () => {
    const work = await company()
    const today = new Date(2026, 11, 17, 12)

    await expect(
      proposeDecision({ root: join(work, '.lore'), proposal: PROPOSAL }),
    ).rejects.toMatchObject({ code: 'not_company' })
    await expect(
      proposeDecision({ root: work, proposal: { ...PROPOSAL, why: ' ' } }),
    ).rejects.toMatchObject({ code: 'invalid_input', message: 'A decision needs why.' })

    await writeFile(join(work, 'notes.md'), 'unsaved\n')
    await expect(proposeDecision({ root: work, proposal: PROPOSAL })).rejects.toMatchObject({
      code: 'dirty_tree',
      message: expect.stringContaining('the decision is a commit of its own'),
    })
    await rm(join(work, 'notes.md'))

    await proposeDecision({ root: work, proposal: PROPOSAL, today })
    git(['switch', '--quiet', 'main'], work)
    await expect(proposeDecision({ root: work, proposal: PROPOSAL, today })).rejects.toMatchObject({
      code: 'branch_exists',
      message: expect.stringContaining('from an earlier proposal'),
    })
  })
})

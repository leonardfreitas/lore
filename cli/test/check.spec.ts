import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkProject, checkText } from '../../engine/src/check.ts'
import { generate } from '../../engine/src/generate.ts'
import { SUMS, WORKFLOW_PATH } from '../../engine/src/sums.ts'

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')
const cli = resolve(import.meta.dirname, '../src/cli.ts')

function lore(args: string[], cwd: string) {
  return spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
}

// The CI's step, as the workflow Lore wrote runs it: its script, in `.lore/`, with a runner's temporary folder.
async function ciStep(target: string) {
  const workflow = await readFile(join(target, WORKFLOW_PATH), 'utf8')
  const script = workflow
    .split('run: |\n')[1]
    ?.split('\n')
    .map((line) => line.replace(/^ {10}/, ''))
    .join('\n')
  const temp = await mkdtemp(join(tmpdir(), 'lore-runner-'))

  return spawnSync('bash', ['-e', '-c', script ?? 'false'], {
    cwd: join(target, '.lore'),
    encoding: 'utf8',
    env: { ...process.env, RUNNER_TEMP: temp },
  })
}

// GNU's sha256sum, which the CI runs on Linux, or the one macOS ships with the same flags.
const hasSha256sum = spawnSync('sha256sum', ['--version']).status === 0

describe('lore check', () => {
  let root = ''
  let target = ''

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-check-'))
    target = join(root, 'shop')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'shop',
        types: ['api'],
        apps: [{ name: 'api', type: 'api' }],
        architecture: 'alone',
        multiTenant: false,
        multiLanguage: false,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social: [],
      },
    })
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('passes a project as Lore wrote it, with its sums and the CI step that reads them', async () => {
    const sums = await readFile(join(target, '.lore', SUMS), 'utf8')

    expect(sums).not.toContain('config.json')
    expect(sums).toMatch(/^[0-9a-f]{64} {2}INDEX\.md$/m)
    expect(sums).toMatch(/^[0-9a-f]{64} {2}base\/api\/structure\.md$/m)
    expect(sums).not.toContain(SUMS)
    expect(await readFile(join(target, WORKFLOW_PATH), 'utf8')).toContain(
      'sha256sum --check --quiet --strict SHA256SUMS',
    )

    const checked = await checkProject({ root: target })
    expect(checked).toMatchObject({ scope: 'project', passed: true, findings: [], exceptions: [] })

    const run = lore(['check'], target)
    expect(run.status).toBe(0)
    expect(run.stdout).toContain('.lore/ is as Lore wrote it.')
  })

  it.skipIf(!hasSha256sum)(
    'agrees with the CI step, which needs neither Lore nor the company',
    async () => {
      expect((await ciStep(target)).status).toBe(0)

      // The last sync's report is not one of the rules.
      await mkdir(join(target, '.lore/sync'), { recursive: true })
      await writeFile(join(target, '.lore/sync/SYNC.md'), '# A sync\n')
      expect((await ciStep(target)).status).toBe(0)

      await appendFile(join(target, '.lore/base/api/structure.md'), '\nOurs.\n')
      expect((await ciStep(target)).status).toBe(1)
    },
  )

  it.skipIf(!hasSha256sum)('fails in CI on a file added to .lore/ by hand', async () => {
    await writeFile(join(target, '.lore/base/api/ours.md'), '# Ours\n')

    const step = await ciStep(target)
    expect(step.status).toBe(1)
    expect(step.stdout).toContain('base/api/ours.md')
  })

  it('fails on a file of .lore/ edited, added or removed by hand, and counts CRLF as LF', async () => {
    await appendFile(join(target, '.lore/base/api/structure.md'), '\nOurs.\n')
    await writeFile(join(target, '.lore/base/api/ours.md'), '# Ours\n')
    await rm(join(target, '.lore/INDEX.md'))
    // A Windows checkout's line endings are the same file, and the project adds its languages to config.json.
    const context = join(target, '.lore/core/context.md')
    await writeFile(context, (await readFile(context, 'utf8')).replaceAll('\n', '\r\n'))
    await appendFile(join(target, '.lore/config.json'), '\n')

    const checked = await checkProject({ root: target })

    expect(checked.passed).toBe(false)
    expect(checked.findings.map(({ level, code, path }) => [level, code, path])).toEqual([
      ['error', 'removed', '.lore/INDEX.md'],
      ['error', 'edited', '.lore/base/api/structure.md'],
      ['error', 'added', '.lore/base/api/ours.md'],
    ])
    expect(checkText(checked)).toContain('git checkout -- .lore')

    const run = lore(['check'], target)
    expect(run.status).toBe(1)
    expect(run.stdout).toContain('.lore/base/api/structure.md was edited by hand.')

    const json = JSON.parse(lore(['check', '--json'], target).stdout)
    expect(json).toMatchObject({ ok: true, data: { passed: false } })
  })

  it('lists the exceptions of .context/, and warns of one to the base, to a file gone, or with no reason', async () => {
    await mkdir(join(target, '.context/api'), { recursive: true })
    await writeFile(
      join(target, '.context/api/errors.md'),
      [
        '# Errors',
        '',
        '## Rationale',
        '',
        'Replaces `.lore/defaults/api/errors.md`: our clients read `code`, not `detail`.',
        'Replaces .lore/base/api/structure.md: we keep the ORM in the domain.',
        'Replaces `.lore/defaults/api/gone.md`: it was wrong.',
        'Replaces `.lore/defaults/api/routes.md`',
        '',
      ].join('\n'),
    )

    const checked = await checkProject({ root: target })

    expect(checked.passed).toBe(true)
    expect(checked.exceptions).toEqual([
      {
        file: '.context/api/errors.md',
        replaces: '.lore/defaults/api/errors.md',
        reason: 'our clients read `code`, not `detail`.',
      },
      {
        file: '.context/api/errors.md',
        replaces: '.lore/base/api/structure.md',
        reason: 'we keep the ORM in the domain.',
      },
      {
        file: '.context/api/errors.md',
        replaces: '.lore/defaults/api/gone.md',
        reason: 'it was wrong.',
      },
      { file: '.context/api/errors.md', replaces: '.lore/defaults/api/routes.md', reason: '' },
    ])
    expect(checked.findings.map(({ level, code }) => [level, code])).toEqual([
      ['warning', 'replaces_base'],
      ['warning', 'replaces_missing'],
      ['warning', 'no_reason'],
    ])
    expect(existsSync(join(target, '.lore/defaults/api/errors.md'))).toBe(true)

    const run = lore(['check'], target)
    expect(run.status).toBe(0)
    expect(run.stdout).toContain('.lore/defaults/api/errors.md, in .context/api/errors.md')
  })
})

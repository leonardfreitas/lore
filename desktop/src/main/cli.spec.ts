// Against real processes: a mock of them would only prove that the mock matches our assumptions.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { CliError, runCli } from './cli.ts'
import { findNode, machineReport } from './environment.ts'

test('finds the Node it runs everything with', async () => {
  const node = await findNode()

  expect(node?.path).toBeTruthy()
  expect(Number(node?.version.split('.')[0])).toBeGreaterThanOrEqual(22)
})

test('doctor reports the checks with the user’s Node, not the one the Desktop runs in', async () => {
  const node = await findNode()
  if (node === undefined) throw new Error('No Node on this machine.')

  const report = await machineReport({ ...node, version: '20.0.0' })

  expect(report.checks.find((check) => check.id === 'node')).toMatchObject({
    status: 'fail',
    detail: expect.stringContaining('20.0.0'),
  })
  expect(report.checks.find((check) => check.id === 'pnpm')?.required).toBe(true)
})

test('a missing script fails as a CliError, not as an unhandled crash', async () => {
  await expect(runCli([], { cli: join(tmpdir(), 'no-such-script.mjs') })).rejects.toBeInstanceOf(
    CliError,
  )
})

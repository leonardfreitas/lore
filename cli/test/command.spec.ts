import { describe, expect, it } from 'vitest'
import { readCommand, spawnCommand } from '../../engine/src/command.ts'

describe('the commands the engine runs', () => {
  // pnpm stands in for every tool the CLI runs: on Windows it is a .cmd shim, the case a shell is needed for.
  it('runs a tool by name and hands back its output', async () => {
    const result = await readCommand('pnpm', ['--version'], 10_000)

    expect(result.ok).toBe(true)
    expect(result.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/)
  })

  // Not on Windows, where the shell line takes no parentheses.
  it.skipIf(process.platform === 'win32')(
    'gives up on a tool that does not answer in time',
    async () => {
      const result = await readCommand('node', ['-e', 'setTimeout(()=>{},5000)'], 200)

      expect(result.ok).toBe(false)
    },
  )

  it('runs a long tool and hands its output to a function, chunk by chunk', async () => {
    const chunks: string[] = []
    const result = await spawnCommand('pnpm', ['--version'], {
      cwd: process.cwd(),
      output: (chunk) => chunks.push(chunk),
    })

    expect(result).toMatchObject({ status: 0, signal: null })
    expect(chunks.join('').trim()).toMatch(/^\d+\.\d+\.\d+/)
  })

  it.runIf(process.platform === 'win32')('refuses an argument a shell would split', () => {
    expect(() => readCommand('pnpm', ['a b'], 10_000)).toThrow('cannot be passed through a shell')
  })
})

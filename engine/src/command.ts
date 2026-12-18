import { type StdioOptions, spawn } from 'node:child_process'

const windows = process.platform === 'win32'

// Only what the CLI itself writes: no space, quote or shell operator, so one line means the same in any shell.
const PLAIN = /^[\w@.:/={}-]+$/

// On Windows pnpm is a .cmd shim, which Node starts only through a shell, and a shell given an argument list is
// deprecated (DEP0190), so there the command goes as one line.
function shellLine(command: string, args: string[]): string {
  for (const part of [command, ...args]) {
    if (!PLAIN.test(part)) {
      throw new Error(`${part} cannot be passed through a shell unquoted`)
    }
  }

  return [command, ...args].join(' ')
}

/**
 * Where a long child's output goes: to the terminal as it is, to stderr (under --json stdout belongs to the result
 * document), or, chunk by chunk, to whoever runs the engine, such as the Desktop's log.
 */
export type ChildOutput = 'inherit' | 'stderr' | ((chunk: string) => void)

export type Finished = { status: number | null; signal: NodeJS.Signals | null; error?: Error }

/**
 * Runs a long tool, such as `pnpm install`, without holding the event loop: the Desktop runs the engine in
 * Electron's main process, which would freeze until the child ends.
 */
export function spawnCommand(
  command: string,
  args: string[],
  { cwd, output }: { cwd: string; output: ChildOutput },
): Promise<Finished> {
  const stdio: StdioOptions =
    output === 'inherit'
      ? 'inherit'
      : output === 'stderr'
        ? ['ignore', 2, 2]
        : ['ignore', 'pipe', 'pipe']
  const child = windows
    ? spawn(shellLine(command, args), { cwd, stdio, shell: true })
    : spawn(command, args, { cwd, stdio })

  if (typeof output === 'function') {
    child.stdout?.on('data', (chunk: Buffer) => output(chunk.toString()))
    child.stderr?.on('data', (chunk: Buffer) => output(chunk.toString()))
  }

  return new Promise((done) => {
    child.on('error', (error) => done({ status: null, signal: null, error }))
    child.on('close', (status, signal) => done({ status, signal }))
  })
}

/**
 * A short tool's first answer, read without holding the event loop: `docker info` against a stopped engine can take
 * until the timeout, and the Desktop asks it in Electron's main process.
 */
export function readCommand(
  command: string,
  args: string[],
  timeout: number,
): Promise<{ ok: boolean; stdout: string }> {
  const stdio: StdioOptions = ['ignore', 'pipe', 'ignore']
  const child = windows
    ? spawn(shellLine(command, args), { stdio, shell: true, timeout })
    : spawn(command, args, { stdio, timeout })
  let stdout = ''

  child.stdout?.on('data', (chunk: Buffer) => {
    stdout += chunk.toString()
  })

  return new Promise((done) => {
    child.on('error', () => done({ ok: false, stdout }))
    child.on('close', (status) => done({ ok: status === 0, stdout }))
  })
}

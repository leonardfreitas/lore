// Every call to a script that answers in the CLI's JSON envelope: a project's `scripts/ports.mjs` and
// `scripts/database.mjs`, run with the user's Node. Always with --json: stdout carries exactly one document, stderr
// carries the log meant for a person. Lore itself is reached through the engine, in this process.
// Never inside a pseudo terminal, which merges the two streams and breaks reading the document.
import { spawn } from 'node:child_process'
import { findNode } from './environment.ts'

export type Envelope<T> =
  | { ok: true; command: string; data: T }
  | { ok: false; command: string; error: { code: string; message: string }; data?: unknown }

/** An envelope plus what a person would have seen: the CLI's own log, and the exit code. */
export type CliResult<T> = { envelope: Envelope<T>; log: string; exitCode: number | null }

export class CliError extends Error {
  readonly code: string
  readonly log: string

  constructor(code: string, message: string, log: string) {
    super(message)
    this.code = code
    this.log = log
  }
}

export type CliOptions = {
  /** The script to run. */
  cli: string
  /** The working directory the script runs in. */
  cwd?: string
  onLog?: (chunk: string) => void
}

/** Runs one CLI command and returns its document, its log and its exit code, without throwing. */
export async function runCli<T>(
  args: string[],
  { cli, cwd, onLog }: CliOptions,
): Promise<CliResult<T>> {
  const node = await findNode()

  if (node === undefined) {
    throw new CliError('no_node', 'Node was not found on this machine.', '')
  }

  return new Promise((done, fail) => {
    const child = spawn(node.path, [cli, ...args, '--json'], { cwd, env: process.env })
    let out = ''
    let log = ''

    child.stdout.on('data', (chunk: Buffer) => {
      out += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString()
      log += text
      onLog?.(text)
    })
    child.on('error', (error) => fail(new CliError('spawn_failed', error.message, log)))
    child.on('close', (exitCode) => {
      try {
        done({ envelope: JSON.parse(out) as Envelope<T>, log, exitCode })
      } catch {
        // A CLI that cannot even print its document is a broken embed, not a command that failed.
        fail(
          new CliError(
            'unreadable',
            `The CLI printed no JSON document (exit ${exitCode}): ${out.slice(0, 200)}`,
            log,
          ),
        )
      }
    })
  })
}

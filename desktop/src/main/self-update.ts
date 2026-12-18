// Updating Lore itself, through the installer in the clone this app was built from: the same script that installed
// it, so there is one way to install and one way to update. An installed clone sits detached at a release; a clone
// on a branch is someone's working copy, which git updates, and the app says so instead of offering a button.
import { execFile, spawn } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { compareVersions } from '../../../engine/src/sync.ts'
import type { LoreUpdate } from '../shared/ipc.ts'

const run = promisify(execFile)

// Git never asks for a password here: the app has no terminal to answer in, so a question fails instead. It reaches
// GitHub with the credentials it already keeps, as the person set them up. Read when called, after the Desktop has taken the shell's PATH.
function quietGit(): NodeJS.ProcessEnv {
  return { ...process.env, GIT_TERMINAL_PROMPT: '0' }
}

/** The newest release in the clone's origin, read without fetching anything. */
export async function checkLoreUpdate(clone: string, version: string): Promise<LoreUpdate> {
  try {
    await run('git', ['-C', clone, 'symbolic-ref', '-q', 'HEAD'])
    return { state: 'development', version, clone }
  } catch {
    // Detached, as an install is; or not a clone at all, which the next call finds.
  }

  let listed: string

  try {
    listed = (
      await run('git', ['-C', clone, 'ls-remote', '--tags', '--refs', 'origin', 'v*'], {
        env: quietGit(),
        timeout: 30_000,
      })
    ).stdout
  } catch {
    return { state: 'unreachable', version }
  }

  const latest = listed
    .split('\n')
    .map((line) => line.split('refs/tags/v')[1]?.trim())
    .filter((tag): tag is string => tag !== undefined && /^\d+\.\d+\.\d+$/.test(tag))
    .sort(compareVersions)
    .at(-1)

  return latest !== undefined && compareVersions(latest, version) > 0
    ? { state: 'available', version, latest }
    : { state: 'current', version }
}

// The installer in the clone, as each system runs it, with its options as that system's script writes them.
function installer(clone: string, unix: string[], windows: string[]): [string, string[]] {
  return process.platform === 'win32'
    ? [
        'powershell',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          join(clone, 'install.ps1'),
          '-Update',
          ...windows,
        ],
      ]
    : ['sh', [join(clone, 'install.sh'), '--update', ...unix]]
}

/**
 * Brings the clone to the latest release and builds the new app beside this one, which keeps running: nothing is
 * replaced until `restartIntoUpdate`. A failure leaves the clone where it was, and this app as it is.
 */
export function updateLore(clone: string, onLog: (chunk: string) => void): Promise<boolean> {
  const [command, args] = installer(clone, ['--keep-app'], ['-KeepApp'])

  return new Promise((done) => {
    const child = spawn(command, args, { env: quietGit(), windowsHide: true })

    child.stdout.on('data', (chunk: Buffer) => onLog(chunk.toString()))
    child.stderr.on('data', (chunk: Buffer) => onLog(chunk.toString()))
    child.on('error', (error) => {
      onLog(`${error.message}\n`)
      done(false)
    })
    child.on('close', (code) => done(code === 0))
  })
}

/** Hands over to the installer, which waits for this process to end, puts the new app in place and opens it. */
export function restartIntoUpdate(clone: string, pid: number): void {
  const [command, args] = installer(
    clone,
    ['--install-app', '--wait', String(pid)],
    ['-InstallApp', '-Wait', String(pid)],
  )
  // No console window on Windows: closing one would end the installer halfway through placing the app.
  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
    env: quietGit(),
    windowsHide: true,
  })

  child.unref()
}

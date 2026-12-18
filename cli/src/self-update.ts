import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { loreClone } from '../../engine/src/root.ts'
import { PACKAGE } from '../../engine/src/version.ts'

// Brings this Lore to its latest release. With a clone, through the installer in it, which brings the Desktop too and
// says what it does as it goes; the installer refuses a clone on a branch, which is someone's working copy and git's
// to update. With the npm package alone, through npm.
export function runSelfUpdate(): Promise<number> {
  const clone = loreClone()
  const windows = process.platform === 'win32'
  const [command, args]: [string, string[]] =
    clone === undefined
      ? ['npm', ['install', '--global', `${PACKAGE}@latest`]]
      : windows
        ? [
            'powershell',
            [
              '-NoProfile',
              '-ExecutionPolicy',
              'Bypass',
              '-File',
              join(clone, 'install.ps1'),
              '-Update',
            ],
          ]
        : ['sh', [join(clone, 'install.sh'), '--update']]

  return new Promise((done) => {
    // npm is a .cmd file on Windows, which Node starts only through a shell.
    const child = spawn(command, args, { stdio: 'inherit', shell: windows && command === 'npm' })

    child.on('error', () => done(1))
    child.on('close', (code) => done(code ?? 1))
  })
}

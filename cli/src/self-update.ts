import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { loreRoot } from '../../engine/src/root.ts'

// Brings this Lore to its latest release through the installer in its own clone, which says what it does as it goes.
// The installer refuses a clone on a branch: that is someone's working copy, which git updates.
export function runSelfUpdate(): Promise<number> {
  const root = loreRoot()
  const [command, args] =
    process.platform === 'win32'
      ? [
          'powershell',
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            join(root, 'install.ps1'),
            '-Update',
          ],
        ]
      : ['sh', [join(root, 'install.sh'), '--update']]

  return new Promise((done) => {
    const child = spawn(command, args, { stdio: 'inherit' })

    child.on('error', () => done(1))
    child.on('close', (code) => done(code ?? 1))
  })
}

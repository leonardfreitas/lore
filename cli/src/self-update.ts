import { spawn } from 'node:child_process'
import { loreClone } from '../../engine/src/root.ts'
import { PACKAGE } from '../../engine/src/version.ts'

// Brings this Lore to its latest release, through npm. A Lore that runs from a clone of its repository is someone's
// working copy, which git updates, never npm.
export function runSelfUpdate(): Promise<number> {
  const clone = loreClone()

  if (clone !== undefined) {
    console.error(
      `This Lore runs from a clone of its repository, ${clone}: update it with git there.`,
    )
    return Promise.resolve(1)
  }

  const windows = process.platform === 'win32'

  return new Promise((done) => {
    // npm is a .cmd file on Windows, which Node starts only through a shell.
    const child = spawn('npm', ['install', '--global', `${PACKAGE}@latest`], {
      stdio: 'inherit',
      shell: windows,
    })

    child.on('error', () => done(1))
    child.on('close', (code) => done(code ?? 1))
  })
}

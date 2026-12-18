// Checks a packaged build the way a user gets it, without a human watching.
//
//   pnpm package && node scripts/smoke.mjs
//
// It starts the app with the environment an app opened from the desktop receives: on macOS launchd's PATH from
// Finder, on Linux the bare system PATH a desktop entry may start with, and nothing else. Then it asks the renderer
// itself what the bridge returned and what the window shows. The app is closed at the end.
// Anything that needs a native dialog, such as adding a folder, is not reachable from here on purpose.
// On Linux it needs a display: in CI it runs under xvfb-run, against the installed deb.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const FINDER_PATH = '/usr/bin:/bin:/usr/sbin:/sbin'
const LINUX_PATH = '/usr/bin:/bin'
const PORT = 9333

/**
 * The binary to check: `SMOKE_BINARY` when set, such as an installed package's (`/usr/bin/lore-desktop`), or else
 * where Packager puts it in out/: inside the bundle on macOS, named by executableName on Linux (forge.config.js).
 */
function packagedBinary() {
  const out = join(import.meta.dirname, '..', 'out')
  const bundle = readdirSync(out).find((entry) => entry.startsWith('Lore Desktop-'))

  if (bundle === undefined) throw new Error('No packaged app in out/. Run `pnpm package` first.')

  return {
    darwin: join(out, bundle, 'Lore Desktop.app', 'Contents', 'MacOS', 'Lore Desktop'),
    linux: join(out, bundle, 'lore-desktop'),
    win32: join(out, bundle, 'Lore Desktop.exe'),
  }[process.platform]
}

const binary = process.env.SMOKE_BINARY || packagedBinary()

if (binary === undefined || !existsSync(binary)) throw new Error(`No binary at ${binary}`)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Nothing but what the desktop hands an app: inheriting this shell's PATH would hide exactly the bug fix-path
 * exists for. Linux also passes on the display, which the app cannot open a window without. Windows gets the
 * variables every session has and a PATH of System32 alone, so Node and pnpm must come from the registry or a usual
 * install folder (src/main/windows-path.ts).
 */
const environment = {
  darwin: { PATH: FINDER_PATH, HOME: process.env.HOME },
  linux: {
    PATH: LINUX_PATH,
    HOME: process.env.HOME,
    DISPLAY: process.env.DISPLAY,
    XAUTHORITY: process.env.XAUTHORITY,
  },
  win32: {
    ...Object.fromEntries(
      [
        'SystemRoot',
        'windir',
        'SystemDrive',
        'ComSpec',
        'PATHEXT',
        'USERPROFILE',
        'USERNAME',
        'HOMEDRIVE',
        'HOMEPATH',
        'APPDATA',
        'LOCALAPPDATA',
        'ProgramFiles',
        'ProgramFiles(x86)',
        'ProgramData',
        'TEMP',
        'TMP',
      ].map((name) => [name, process.env[name]]),
    ),
    PATH: join(process.env.SystemRoot ?? 'C:\\Windows', 'System32'),
  },
}[process.platform]

const child = spawn(binary, [`--remote-debugging-port=${PORT}`], {
  env: Object.fromEntries(
    Object.entries(environment ?? {}).filter(([, value]) => value !== undefined),
  ),
  stdio: ['ignore', 'pipe', 'pipe'],
})
let log = ''
child.stdout.on('data', (chunk) => (log += chunk))
child.stderr.on('data', (chunk) => (log += chunk))

async function page() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      const found = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl)
      if (found) return found
    } catch {
      // Not listening yet.
    }
    await sleep(500)
  }
  throw new Error(`The app never exposed a page. Its output:\n${log}`)
}

function evaluate(socket, expression, id, timeoutMs = 300_000) {
  return new Promise((done, fail) => {
    const timer = setTimeout(
      () => fail(new Error(`\`${expression.slice(0, 60)}\` never answered. App output:\n${log}`)),
      timeoutMs,
    )
    const settle = (finish) => (value) => {
      clearTimeout(timer)
      finish(value)
    }
    done = settle(done)
    fail = settle(fail)
    const onMessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.id !== id) return
      socket.removeEventListener('message', onMessage)
      const result = message.result?.result
      if (result?.subtype === 'error') return fail(new Error(result.description))
      done(result?.value)
    }
    socket.addEventListener('message', onMessage)
    socket.send(
      JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: true, returnByValue: true },
      }),
    )
  })
}

try {
  const target = await page()
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true })
    socket.addEventListener('error', fail, { once: true })
  })

  // The language switches without a restart: Spanish first, read back from the window, then English, whose words the
  // checks below read. The user's own choice, or its absence, is put back at the end.
  const language = await evaluate(socket, 'window.lore.locale.get()', 90)
  await evaluate(socket, "window.lore.locale.set('es')", 92)
  let spanish = ''
  for (let attempt = 0; attempt < 20 && !spanish.includes('Proyectos'); attempt++) {
    spanish = await evaluate(
      socket,
      "document.documentElement.lang + '\\n' + document.body.innerText",
      400 + attempt,
    )
    if (!spanish.includes('Proyectos')) await sleep(250)
  }
  await evaluate(socket, "window.lore.locale.set('en')", 93)

  const environment = await evaluate(socket, 'window.lore.environment()', 1)
  const projects = await evaluate(socket, 'window.lore.projects.list()', 2)
  // The registry asked from the packaged app: the CLI in use, and whether a newer one exists.
  const cli = await evaluate(socket, 'window.lore.cli.status()', 14)
  // Waits for the screen to have rendered the report rather than its loading state.
  let text = ''
  for (let attempt = 0; attempt < 20 && !text.includes('Projects'); attempt++) {
    text = await evaluate(socket, 'document.body.innerText', 10 + attempt)
    if (!text.includes('Projects')) await sleep(250)
  }

  // Creating for real, through the packaged app: the bundled engine, `pnpm install` and the list, in one go.
  const parent = mkdtempSync(join(tmpdir(), 'lore-desktop-smoke-'))
  const created = await evaluate(
    socket,
    `window.lore.projects.create(${JSON.stringify({
      parent,
      name: 'smoke-web',
      apps: [{ name: 'web', type: 'web' }],
      architecture: 'alone',
      multiTenant: false,
      multiLanguage: false,
      languages: ['en'],
      mcp: false,
      email: false,
      social: [],
    })})`,
    3,
  )
  const listed = await evaluate(socket, 'window.lore.projects.list()', 4)

  // The company "new project" offers, through the bundled engine and the PATH's git: none on most machines.
  const company = await evaluate(socket, 'window.lore.projects.company()', 15)
  // The company's screen, through the same engine: none on most machines.
  const overview = await evaluate(socket, 'window.lore.company.overview()', 16)

  // The project screen lists the project's apps, from its config: the Desktop runs none of them. Below them, what
  // `lore check` found: nothing, in a project just made.
  const run = { screenHasApp: false, screenHasCheck: false }

  if (created?.ok) {
    await evaluate(
      socket,
      `window.location.hash = '#/project?path=' + encodeURIComponent(${JSON.stringify(created.project.path)})`,
      11,
    )
    for (let attempt = 0; attempt < 20 && !(run.screenHasApp && run.screenHasCheck); attempt++) {
      const screen = await evaluate(socket, 'document.body.innerText', 200 + attempt)
      run.screenHasApp =
        typeof screen === 'string' && /\bApps\b/.test(screen) && screen.includes('web')
      run.screenHasCheck = typeof screen === 'string' && screen.includes('Nothing to report')
      if (!(run.screenHasApp && run.screenHasCheck)) await sleep(500)
    }
  }

  // The knowledge base, read through the same bridge the screen uses, and the refusal that guards it.
  // Read while the project still exists: everything below deletes it.
  const docs = created?.ok
    ? {
        index: await evaluate(
          socket,
          `window.lore.docs.read(${JSON.stringify(created.project.path)})`,
          9,
        ),
        outside: await evaluate(
          socket,
          `window.lore.docs.read(${JSON.stringify(created.project.path)}, '../package.json')`,
          10,
        ),
      }
    : {}

  if (created?.ok) {
    await evaluate(
      socket,
      `window.lore.projects.remove(${JSON.stringify(created.project.path)})`,
      5,
    )
  }
  rmSync(parent, { recursive: true, force: true })

  const failures = []
  if (environment?.node === undefined)
    failures.push("the app found no Node with the desktop's PATH")
  if (!Array.isArray(environment?.checks) || environment.checks.length === 0) {
    failures.push('`lore doctor` returned no checks')
  }
  if (typeof cli?.version !== 'string') failures.push('the CLI status named no version')
  if (cli?.error !== undefined) failures.push(`the npm registry could not be asked: ${cli.error}`)
  if (!Array.isArray(projects)) failures.push('the projects bridge answered nothing')
  if (created?.ok !== true) failures.push(`creating a project failed: ${JSON.stringify(created)}`)
  if (!listed?.some((one) => one.name === 'smoke-web')) {
    failures.push('the created project did not reach the list')
  }
  if (!run.screenHasApp) failures.push("the project screen did not list the project's app")
  if (!run.screenHasCheck) failures.push('the project screen did not show its check')
  if (!['none', 'ready', 'failed'].includes(company?.state)) {
    failures.push(`the company bridge answered nothing: ${JSON.stringify(company)}`)
  }
  if (!['none', 'ready', 'failed'].includes(overview?.state)) {
    failures.push(`the company screen's bridge answered nothing: ${JSON.stringify(overview)}`)
  }
  if (!docs.index?.ok || !docs.index.text.includes('#'))
    failures.push('.lore/INDEX.md was not read')
  if (docs.outside?.ok !== false) failures.push('a document outside .lore/ was readable')
  if (!text.includes('Projects')) failures.push('the window rendered nothing')
  if (!spanish.startsWith('es-419') || !spanish.includes('Proyectos')) {
    failures.push('the window did not switch to Spanish without a restart')
  }

  console.log(
    JSON.stringify(
      {
        environment,
        cli,
        projects,
        created,
        company,
        overview: overview?.state,
        run,
        docs: {
          index: docs.index?.ok,
          indexProblem: docs.index?.message,
          outside: docs.outside?.ok,
        },
        screen: text.split('\n').filter(Boolean),
      },
      null,
      2,
    ),
  )

  // The language pinned above belongs to the user, not to this check.
  await evaluate(
    socket,
    `window.lore.locale.set(${language?.chosen ? JSON.stringify(language.locale) : 'undefined'})`,
    91,
  )

  if (failures.length > 0) {
    console.error(`\nSmoke failed:\n- ${failures.join('\n- ')}\n\nThe app's own output:\n${log}`)
    process.exitCode = 1
  } else {
    console.log("\nSmoke passed: packaged app, the desktop's PATH, bridge and screen.")
  }
} finally {
  child.kill('SIGTERM')
}

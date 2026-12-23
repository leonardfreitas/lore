import { execFileSync, execSync, spawn, spawnSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { types: { type: 'string' }, architecture: { type: 'string' } },
})

// Like lore new, the layout is never assumed: a wrong one would check the wrong paths.
if (!['alone', 'monorepo'].includes(values.architecture)) {
  throw new Error('Pass --architecture alone or --architecture monorepo.')
}

const [project] = positionals
const types = (values.types ?? '').split(',').filter(Boolean)
const workspace = values.architecture === 'monorepo'
const dbPort = process.env.LORE_DB_PORT ?? '5432'
const appPort = 3000
const webPort = 4173

const windows = process.platform === 'win32'

const config = JSON.parse(readFileSync(join(project, '.lore', 'config.json'), 'utf8'))
// A project of one language has its pages at `/` and no language per account; one from before 0.10.0 too.
const base = config.multiLanguage === true ? config.languages[0].toLowerCase() : undefined
// Every app by its name; a project written before apps had names holds one per type, named after it.
const apps = config.apps ?? types.map((type) => ({ name: type, type }))
const appsOfType = (type) => apps.filter((app) => app.type === type)
// A web app is verified by its framework; one written before frameworks was Vite's.
const websOn = (framework) =>
  appsOfType('web').filter((app) => (app.framework ?? 'vite') === framework)
const appDir = (app) => (workspace ? join(project, 'apps', app.name) : project)
const envValue = (app, key) =>
  new RegExp(`^${key}=(.*)$`, 'm').exec(
    readFileSync(join(appDir(app), '.env.example'), 'utf8'),
  )?.[1]
// The first API signs people in, and the clients, the contract and the workers talk to it. Each one after it is a
// basic API, proved on its own port with its own database.
const [apiApp, ...basicApis] = appsOfType('api')

// On Windows pnpm is a .cmd shim, which Node starts only through a shell, and a shell given an argument list is
// deprecated (DEP0190): there the command goes as one line, each part quoted when it needs it.
function commandLine(parts) {
  return parts
    .map((part) => (/^[\w@+=:,./\\!-]+$/.test(part) ? part : `"${part.replaceAll('"', '""')}"`))
    .join(' ')
}

function run(command, args, cwd, env = {}) {
  const options = { cwd, encoding: 'utf8', env: { ...process.env, ...env } }

  return windows
    ? execSync(commandLine([command, ...args]), options)
    : execFileSync(command, args, options)
}

// The API's database and its tests run Postgres in Docker, from a Linux image. A GitHub Windows runner's Docker runs
// Windows containers only, so there they cannot run, and this says so rather than passing in silence.
function linuxContainers() {
  const engine = spawnSync('docker', ['info', '--format', '{{.OSType}}'], { encoding: 'utf8' })
  const os = engine.status === 0 ? engine.stdout.trim() : 'none'

  return { ok: os === 'linux', os }
}

const containers = apiApp !== undefined ? linuxContainers() : { ok: true }

function skip(what) {
  const here =
    containers.os === 'none'
      ? 'no Docker engine answers here'
      : `this one runs ${containers.os} containers`

  process.stdout.write(`- skipped ${what}: it needs Docker running Linux containers, and ${here}\n`)
}

function step(name, fn) {
  process.stdout.write(`→ ${name}\n`)
  return fn()
}

async function waitFor(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`${url} never answered`)
}

// What a server prints is kept as well as shown: with email on, the API's mail goes to its log, codes included.
let serverLog = ''

// The server and what it started, on Windows, by creation time as well as parent id: Windows gives the number of an
// exited process to the next one, and a parent id followed alone, as `taskkill /T` follows it, can reach winlogon or
// dwm. A child counts only when it started after its parent.
function windowsTree(root) {
  const listed = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $(if ($_.CreationDate) { $_.CreationDate.ToFileTimeUtc() } else { 0 })" }',
    ],
    { encoding: 'utf8', timeout: 60_000 },
  )
  const all = (listed.stdout ?? '')
    .split('\n')
    .map((line) => line.trim().split(/\s+/).map(Number))
    .filter(([pid, parent]) => Number.isInteger(pid) && Number.isInteger(parent))
  const found = []
  const pending = all.filter(([pid]) => pid === root)

  while (pending.length > 0) {
    const [pid, , created] = pending.shift()

    if (!found.includes(pid)) {
      found.push(pid)
      pending.push(
        ...all.filter(
          ([child, parent, born]) => parent === pid && child !== pid && born >= created,
        ),
      )
    }
  }

  return found
}

async function withServer(command, args, cwd, url, env, body) {
  // In a group of its own, so stopping it stops what it started too: `pnpm preview` leaves vite running otherwise,
  // and the next run's check would be answered by the previous build. Windows has no groups, so the tree is read.
  const options = { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }
  const server = windows
    ? spawn(commandLine([command, ...args]), { ...options, shell: true })
    : spawn(command, args, { ...options, detached: true })
  server.stdout.on('data', (chunk) => {
    process.stdout.write(chunk)
    serverLog += chunk
  })
  try {
    await waitFor(url)
    return await body()
  } finally {
    if (windows) {
      const pids = windowsTree(server.pid).flatMap((pid) => ['/PID', String(pid)])
      if (pids.length > 0) {
        spawnSync('taskkill', ['/F', ...pids], { stdio: 'ignore', timeout: 60_000 })
      }
    } else {
      process.kill(-server.pid, 'SIGTERM')
    }
  }
}

// Always on the one port: a second API's .env publishes its database on the next, which Compose would read.
function compose(api, ...args) {
  writeFileSync(
    join(api, 'compose.port.yml'),
    `services:\n  postgres:\n    ports: !override\n      - '${dbPort}:5432'\n`,
  )
  const files = ['-f', 'docker-compose.yml', '-f', 'compose.port.yml']
  return run('docker', ['compose', '-p', `lore-verify`, ...files, ...args], api)
}

function apiEnv(api) {
  const example = readFileSync(join(api, '.env.example'), 'utf8')
  // The compose service's own database: scripts/database.mjs is what a person runs, and it asks questions.
  const url = `postgresql://app:app@localhost:${dbPort}/app`
  const env = example
    .replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=${url}`)
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${'v'.repeat(40)}`)
  writeFileSync(join(api, '.env'), env)
}

// The first API on appPort, with everything that talks to it; a basic API on its own port, with its readiness alone.
async function verifyApi(app = apiApp) {
  const api = appDir(app)
  const first = app === apiApp
  const port = first ? appPort : Number(envValue(app, 'PORT'))

  if (!containers.ok) {
    step(`${app.name}: build`, () => run('pnpm', ['build'], api))
    skip(`the ${app.name} tests, its migrations and its start`)
    return
  }

  step(`${app.name}: compose up`, () => compose(api, 'up', '-d', '--wait'))
  try {
    apiEnv(api)
    step(`${app.name}: migrate`, () => run('pnpm', ['db:migrate'], api))
    step(`${app.name}: build`, () => run('pnpm', ['build'], api))
    await step(`${app.name}: start and answer readiness`, async () =>
      withServer(
        'node',
        ['dist/infra/http/server.js'],
        api,
        `http://localhost:${port}/api/health/live`,
        {},
        async () => {
          const ready = await (await fetch(`http://localhost:${port}/api/health/ready`)).json()
          if (ready.status !== 'ok') throw new Error(`readiness is ${JSON.stringify(ready)}`)
          if (!first) return
          if (config.mcp === true) await verifyMcpDiscovery()
          if (workspace) {
            for (const web of websOn('vite')) await verifyContract(web)
          }
          if (appsOfType('web').length > 0) await verifyOrigins()
          for (const worker of appsOfType('worker')) await verifyWorkerRun(worker)
        },
      ),
    )
  } finally {
    step(`${app.name}: compose down`, () => compose(api, 'down', '-v'))
    rmSync(join(api, 'compose.port.yml'), { force: true })
  }
}

// An MCP client starts from here: a 401 names this document, and it names the authorization server.
// A worker's job, run once against the API this script started, with the token the API's example names: the whole
// path from the handler to the internal route and its use case. Without the token the route is not there.
async function verifyWorkerRun(app) {
  await step(
    `${app.name}: its job calls the running API, which hides the route from anyone else`,
    async () => {
      const hidden = await fetch(`http://localhost:${appPort}/api/internal/sessions/prune`, {
        method: 'POST',
      })
      if (hidden.status !== 404)
        throw new Error(`an internal route answered ${hidden.status} without the token`)

      const output = run('pnpm', ['invoke'], appDir(app), {
        API_URL: `http://localhost:${appPort}`,
        WORKER_TOKEN: envValue(apiApp, 'WORKER_TOKEN'),
      })
      if (!output.includes('"message":"sessions pruned"')) {
        throw new Error(`the job did not report its work:\n${output}`)
      }
    },
  )
}

function verifyWorker(app) {
  step(`${app.name}: build`, () => run('pnpm', ['build'], appDir(app)))

  // A worker on a host runs in Docker, from an image of its bundle; the image is a Linux one.
  if ((app.framework ?? 'lambda') === 'vps' && containers.ok) {
    step(`${app.name}: build its image`, () =>
      run('docker', ['build', '--quiet', '--tag', `lore-verify-${app.name}`, '.'], appDir(app)),
    )
  }
}

async function verifyMcpDiscovery() {
  const metadata = await (
    await fetch(`http://localhost:${appPort}/.well-known/oauth-protected-resource`)
  ).json()

  if (metadata.resource !== `http://localhost:${appPort}/api/mcp`) {
    throw new Error(`protected resource metadata is ${JSON.stringify(metadata)}`)
  }

  const refused = await fetch(`http://localhost:${appPort}/api/mcp`, { method: 'POST' })

  if (
    refused.status !== 401 ||
    !refused.headers.get('www-authenticate')?.includes('resource_metadata')
  ) {
    throw new Error(`POST /api/mcp without a token answered ${refused.status}`)
  }
}

async function codeIn(pattern, what) {
  for (let i = 0; i < 50; i += 1) {
    const code = pattern.exec(serverLog)?.[1]
    if (code !== undefined) return code
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`no code was ${what}`)
}

const escaped = (text) => text.replace(/[.+]/g, '\\$&')

const codeMailedTo = (email) =>
  codeIn(
    new RegExp(`\\[mail\\] to ${escaped(email)}:[^\\n]*\\n[^\\n]*?(\\d{6})`),
    `mailed to ${email}`,
  )

const codeTextedTo = (phone) =>
  codeIn(new RegExp(`\\[sms\\] to ${escaped(phone)}: (\\d{6})`), `texted to ${phone}`)

// The API allows ten password attempts a minute, and a workspace with many web apps opens more sessions than that. A
// refused attempt is retried once the API says it may be, as a client that respects the limit would.
async function attempt(url, init) {
  for (let tries = 0; ; tries += 1) {
    const response = await fetch(url, init)

    if (response.status !== 429 || tries === 3) return response

    const seconds = Number(response.headers.get('retry-after') ?? 60)
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000))
  }
}

// How the project signs in; a config written before 0.9.0 says nothing, and signed in with a password.
const signIn = config.signIn ?? ['password']

// A session as the web holds one, through the project's own way in: by a code when it has one, which is what a
// person who has never signed up meets; by an account the staff opened, where they open them; else by signing up
// with a password. With email verification on, that
// sign-up opens none: the code the API wrote to its log is entered first, as a person would from their inbox.
async function webSession(origin = 'http://localhost:5173') {
  const API = `http://localhost:${appPort}`
  const headers = { 'content-type': 'application/json', origin }
  const email = `contract-${Date.now()}@example.com`
  let response

  if (!signIn.includes('email-code') && signIn.includes('phone-code')) {
    // A number in a country the template texts by default, new for every session.
    const phone = `+1415555${String(Date.now() % 10_000).padStart(4, '0')}`
    const sent = await attempt(`${API}/api/auth/phone/code`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone }),
    })
    if (sent.status !== 204) throw new Error(`asking for a phone code answered ${sent.status}`)

    response = await attempt(`${API}/api/auth/phone/sign-in`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone, code: await codeTextedTo(phone) }),
    })
    if (!response.ok) throw new Error(`signing in with the texted code answered ${response.status}`)
  } else if (signIn.includes('email-code')) {
    const sent = await attempt(`${API}/api/auth/email/code`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email }),
    })
    if (sent.status !== 204) throw new Error(`asking for a sign-in code answered ${sent.status}`)

    response = await attempt(`${API}/api/auth/email/sign-in`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, code: await codeMailedTo(email) }),
    })
    if (!response.ok) throw new Error(`signing in with the code answered ${response.status}`)
  } else if (config.accounts === 'staff') {
    // Nobody signs up: the API's own command, as built, opens an account with a temporary password, which signs in
    // and is replaced, as a person does at their first sign-in.
    const printed = run(
      'node',
      ['--env-file-if-exists=.env', 'dist/infra/cli/create-admin.js', email],
      appDir(apiApp),
    )
    const temporary = /shown only now: (\S+)/.exec(printed)?.[1]
    if (temporary === undefined) throw new Error(`user:create-admin printed: ${printed}`)

    const first = await attempt(`${API}/api/auth/sign-in`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password: temporary }),
    })
    if (!first.ok)
      throw new Error(`signing in with the temporary password answered ${first.status}`)

    const cookie = first.headers
      .getSetCookie()
      .map((header) => header.split(';')[0])
      .join('; ')
    response = await attempt(`${API}/api/auth/password`, {
      method: 'POST',
      headers: { ...headers, cookie },
      body: JSON.stringify({ currentPassword: temporary, password: 'correct-horse-battery' }),
    })
    if (!response.ok)
      throw new Error(`replacing the temporary password answered ${response.status}`)
  } else {
    response = await attempt(`${API}/api/auth/sign-up`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Contract', email, password: 'correct-horse-battery' }),
    })

    if (response.status !== 201) throw new Error(`sign-up answered ${response.status}`)

    if ((await response.text()).includes('verificationRequired')) {
      response = await attempt(`${API}/api/auth/email/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ email, code: await codeMailedTo(email) }),
      })
      if (!response.ok) throw new Error(`email verification answered ${response.status}`)
    }
  }

  return response.headers
    .getSetCookie()
    .map((header) => header.split(';')[0])
    .join('; ')
}

const originOf = (web) => `http://localhost:${envValue(web, 'WEB_PORT')}`

// Every web app leans on its cookie from its own origin, and the API trusts each of them; nothing else.
async function verifyOrigins() {
  await step('api: trusts every web app, and no other origin', async () => {
    for (const origin of [...appsOfType('web').map(originOf), 'https://elsewhere.invalid']) {
      const trusted = origin !== 'https://elsewhere.invalid'
      const cookie = await webSession(trusted ? origin : undefined)
      const response = await fetch(`http://localhost:${appPort}/api/auth/sign-out`, {
        method: 'POST',
        headers: { cookie, origin },
      })

      if (response.status !== (trusted ? 204 : 403)) {
        throw new Error(`sign-out from ${origin} answered ${response.status}`)
      }
    }
  })
}

async function verifyContract(app) {
  const web = appDir(app)
  const spec = join(web, 'src', 'contract.spec.ts')
  const cookie = await webSession(originOf(app))

  writeFileSync(
    spec,
    `import { createClient, type Profile } from '@app/api-contract'
import { describe, expect, it } from 'vitest'

const API = 'http://localhost:${appPort}'
const ORIGIN = '${originOf(app)}'

describe('the hand-written contract against the running API', () => {
  it('describes what /users/me actually returns', async () => {
    const cookie = process.env.CONTRACT_COOKIE ?? ''
    const api = createClient({
      baseUrl: API,
      fetch: (input, init) =>
        fetch(input, { ...init, headers: { ...init?.headers, cookie, origin: ORIGIN } }),
    })

    const profile: Profile = await api.get<Profile>('/users/me')
    const expected: Array<keyof Profile> = [
      'id',
      'userId',
      'displayName',${base === undefined ? '' : `\n      'locale',`}
      'timezone',
      'createdAt',
      'updatedAt',
    ]

    expect(Object.keys(profile).sort()).toEqual([...expected].sort())
  })
})
`,
  )

  try {
    step(`${app.name}: the contract answers the running API`, () =>
      run('pnpm', ['--filter', app.name, 'test'], project, { CONTRACT_COOKIE: cookie }),
    )
  } finally {
    // The check belongs to CI, not to the generated project: it leaves nothing behind for the next run to lint.
    rmSync(spec, { force: true })
  }
}

async function verifyWeb(app) {
  const web = appDir(app)

  step(`${app.name}: build`, () => run('pnpm', ['build'], web))
  await step(`${app.name}: preview serves it`, () =>
    withServer(
      'pnpm',
      ['preview', '--port', String(webPort), '--strictPort'],
      web,
      `http://localhost:${webPort}/`,
      {},
      async () => {
        const html = await (await fetch(`http://localhost:${webPort}/`)).text()
        if (!html.includes('<div id="root">'))
          throw new Error('the served page has no root element')
      },
    ),
  )
}

// Every page is built ahead of time; the public one carries its metadata, and the HTML ships no React of its own.
async function verifyAstro(app) {
  const web = appDir(app)

  step(`${app.name}: build`, () => run('pnpm', ['build'], web))
  await step(`${app.name}: preview serves its metadata`, () =>
    withServer(
      'pnpm',
      ['preview', '--port', String(webPort)],
      web,
      `http://localhost:${webPort}/`,
      {},
      async () => {
        // `/` sends the browser to a language; the base's home stands for every language's.
        const home = base === undefined ? '/' : `/${base}/`
        const html = await (await fetch(`http://localhost:${webPort}${home}`)).text()
        if (!/<title>/.test(html) || !/<meta name="description"/.test(html)) {
          throw new Error('the served HTML carries no title or description')
        }
        if (/<astro-island/.test(html)) throw new Error('the public home page hydrates an island')
      },
    ),
  )
}

function verifyMobile(app) {
  const mobile = appDir(app)

  step(`${app.name}: bundle ios and android`, () =>
    run('pnpm', ['bundle'], mobile, { EXPO_PUBLIC_API_URL: `http://localhost:${appPort}` }),
  )
}

async function verifyNext(app) {
  const site = appDir(app)
  // Each app on Next starts on the port its own start script names.
  const sitePort = /--port (\d+)/.exec(
    JSON.parse(readFileSync(join(site, 'package.json'), 'utf8')).scripts.start,
  )?.[1]
  const build = step(`${app.name}: build`, () => run('pnpm', ['build'], site))

  // Every page is built once per language, under its language's address; the base's home stands for them all. A
  // project of one language has its home at `/`.
  const home =
    base === undefined ? /[┌└├]\s+○\s+\/(\s|$)/m : new RegExp(`[├└]\\s+●\\s+\\/${base}(\\s|$)`, 'm')

  if (!home.test(build)) {
    throw new Error(`the home route is not static:\n${build}`)
  }

  await step(`${app.name}: start serves its metadata`, () =>
    withServer('pnpm', ['start'], site, `http://localhost:${sitePort}/`, {}, async () => {
      const html = await (await fetch(`http://localhost:${sitePort}/`)).text()
      if (!/<title>/.test(html) || !/<meta name="description"/.test(html)) {
        throw new Error('the served HTML carries no title or description')
      }
    }),
  )
}

step('lint', () => run('pnpm', ['lint'], project))
step('typecheck', () => run('pnpm', ['typecheck'], project))
if (containers.ok) {
  step('test', () => run('pnpm', ['test'], project))
} else if (workspace && apps.length > 1) {
  step('test, except the APIs', () =>
    run(
      'pnpm',
      ['-r', ...appsOfType('api').flatMap((api) => ['--filter', `!${api.name}`]), 'test'],
      project,
    ),
  )
}

for (const app of websOn('vite')) await verifyWeb(app)
for (const app of websOn('next')) await verifyNext(app)
for (const app of websOn('astro')) await verifyAstro(app)
for (const app of appsOfType('mobile')) verifyMobile(app)
for (const app of appsOfType('worker')) verifyWorker(app)
if (apiApp !== undefined) await verifyApi()
for (const app of basicApis) await verifyApi(app)

// The pre-commit hook is a shell script, which Git for Windows runs through the sh it ships.
step('commit, through the pre-commit hook', () => {
  const identity = ['-c', 'user.name=Lore CI', '-c', 'user.email=ci@lore.invalid']

  run('git', ['add', '--all'], project)
  run('git', [...identity, 'commit', '--quiet', '--message', 'Generated'], project)
})

process.stdout.write(
  `\n${project} passed every check${containers.ok ? '' : ', but for what is skipped above'}.\n`,
)

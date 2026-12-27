import { existsSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { copyTemplate } from '../../engine/src/compose.ts'
import {
  applyFeatures,
  cutFeature,
  enabledFor,
  FEATURE_NAMES,
  FEATURES,
  withoutSignIn,
} from '../../engine/src/features.ts'
import { generate } from '../../engine/src/generate.ts'
import { applyLanguages } from '../../engine/src/languages.ts'

/** The migrations a generated API holds, without the package.json that declares them ES modules. */
async function migrations(target: string): Promise<string[]> {
  const names = await readdir(join(target, 'apps/api/migrations'))

  return names.filter((name) => name.endsWith('.ts'))
}

const templates = resolve(import.meta.dirname, '../../templates')
const knowledge = resolve(import.meta.dirname, '../../.lore-templates')

describe('cutFeature', () => {
  const source = [
    "import { mcp } from 'mcp' // lore:mcp",
    "import { kept } from 'kept'",
    '// lore:mcp',
    'mcpOnly()',
    '// lore:end-mcp',
    'always()',
  ].join('\n')

  it('removes every marked line and block when MCP is off', () => {
    expect(cutFeature(source, 'mcp', false)).toBe(
      ["import { kept } from 'kept'", 'always()'].join('\n'),
    )
  })

  it('removes only the markers when MCP is on', () => {
    expect(cutFeature(source, 'mcp', true)).toBe(
      ["import { mcp } from 'mcp'", "import { kept } from 'kept'", 'mcpOnly()', 'always()'].join(
        '\n',
      ),
    )
  })

  it('refuses a block left open', () => {
    expect(() => cutFeature('// lore:mcp\nx()', 'mcp', false)).toThrow('open')
  })

  it('reads a block marked in JSX', () => {
    const jsx = ['<p>a</p>', '{/* lore:email */}', '<p>b</p>', '{/* lore:end-email */}'].join('\n')

    expect(cutFeature(jsx, 'email', false)).toBe('<p>a</p>')
    expect(cutFeature(jsx, 'email', true)).toBe(['<p>a</p>', '<p>b</p>'].join('\n'))
  })

  it('reads a block and a line marked in an env file', () => {
    const env = [
      'A=1',
      '# lore:google',
      'GOOGLE_ID=',
      '# lore:end-google',
      'B=2 # lore:apple',
    ].join('\n')

    expect(cutFeature(env, 'google', false)).toBe(['A=1', 'B=2 # lore:apple'].join('\n'))
    expect(cutFeature(cutFeature(env, 'google', true), 'apple', true)).toBe(
      ['A=1', 'GOOGLE_ID=', 'B=2'].join('\n'),
    )
  })

  it('reads a block marked in Markdown', () => {
    const readme = [
      'A.',
      '<!-- lore:email -->',
      '',
      'B.',
      '<!-- lore:end-email -->',
      '',
      'C.',
    ].join('\n')

    expect(cutFeature(readme, 'email', false)).toBe(['A.', '', 'C.'].join('\n'))
    expect(cutFeature(readme, 'email', true)).toBe(['A.', '', 'B.', '', 'C.'].join('\n'))
  })

  it('cuts only the feature it is asked to', () => {
    const mixed = ['a() // lore:email', 'b() // lore:google', 'c()'].join('\n')

    expect(cutFeature(mixed, 'email', false)).toBe(['b() // lore:google', 'c()'].join('\n'))
  })
})

// Every README a workspace holds: the root's and each app's.
async function readmes(target: string): Promise<string> {
  const apps = await readdir(join(target, 'apps'))
  const paths = [
    join(target, 'README.md'),
    ...apps.map((app) => join(target, 'apps', app, 'README.md')),
  ]

  return (await Promise.all(paths.map((path) => readFile(path, 'utf8')))).join('\n')
}

describe('generate with and without MCP', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function workspace(mcp: boolean): Promise<string> {
    root = await mkdtemp(join(tmpdir(), 'lore-mcp-'))
    const target = join(root, 'acme')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'acme',
        types: ['api', 'web'],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: true,
        languages: ['en'],
        mcp,
        signIn: ['password'],
        email: false,
        social: [],
      },
    })

    return target
  }

  async function everything(target: string): Promise<string> {
    const entries = await readdir(join(target, 'apps'), { withFileTypes: true, recursive: true })
    const texts = await Promise.all(
      entries
        .filter((entry) => entry.isFile() && /\.(tsx?|json)$/.test(entry.name))
        .map((entry) => readFile(join(entry.parentPath, entry.name), 'utf8')),
    )

    return texts.join('\n')
  }

  it('leaves out the server, the consent page, their packages and every marker', async () => {
    const target = await workspace(false)
    const text = await everything(target)

    expect(existsSync(join(target, 'apps/api/src/infra/mcp'))).toBe(false)
    expect(existsSync(join(target, 'apps/api/src/domain/oauth'))).toBe(false)
    expect(existsSync(join(target, 'apps/web/src/routes/_authenticated/consent.tsx'))).toBe(false)
    expect(await migrations(target)).toHaveLength(2)
    expect(
      JSON.parse(await readFile(join(target, 'apps/api/migrations/package.json'), 'utf8')),
    ).toEqual({
      type: 'module',
    })
    expect(text).not.toContain('lore:')
    expect(text).not.toContain('@/domain/oauth')
    expect(text).not.toContain('@modelcontextprotocol')
    expect(await readFile(join(target, 'pnpm-workspace.yaml'), 'utf8')).not.toContain(
      '@modelcontextprotocol',
    )
    expect(existsSync(join(target, '.lore/mcp'))).toBe(false)
    expect(await readmes(target)).not.toMatch(/lore:|\/api\/mcp/)
  })

  it('keeps all of it without a marker, and says so in .lore', async () => {
    const target = await workspace(true)
    const text = await everything(target)
    const config = JSON.parse(await readFile(join(target, '.lore/config.json'), 'utf8'))

    expect(existsSync(join(target, 'apps/api/src/infra/mcp/mcp.server.ts'))).toBe(true)
    expect(existsSync(join(target, 'apps/web/src/routes/_authenticated/consent.tsx'))).toBe(true)
    expect(text).not.toContain('lore:')
    expect(text).toContain("from '@modelcontextprotocol/server'")
    expect(existsSync(join(target, 'apps/api/src/domain/oauth'))).toBe(true)
    expect(await migrations(target)).toHaveLength(3)
    expect(config.mcp).toBe(true)
    expect(existsSync(join(target, '.lore/features/mcp/api/server.md'))).toBe(true)
    expect(await readmes(target)).toContain('`/api/mcp`')
    expect(await readmes(target)).not.toContain('lore:')
  })
})

describe('a basic API', () => {
  const everyFeature = enabledFor({
    mcp: true,
    signIn: ['password', 'email-code', 'phone-code'],
    email: true,
    social: ['google', 'apple'],
    multiLanguage: true,
    multiTenant: true,
    accounts: 'staff',
  })

  it('goes without sign-in and all that rests on it, keeping the languages and the tenancy', () => {
    const basic = withoutSignIn(everyFeature)

    expect(everyFeature['basic-api']).toBe(false)
    expect(FEATURE_NAMES.filter((feature) => basic[feature])).toEqual([
      'basic-api',
      'multi-language',
      'multi-tenant',
    ])
  })

  it('holds the structure alone: no account, no table, no secret, no marker', async () => {
    const root = await mkdtemp(join(tmpdir(), 'lore-basic-'))
    const api = join(root, 'billing')

    onTestFinished(() => rm(root, { recursive: true, force: true }))
    await copyTemplate(templates, 'api', api)
    await applyFeatures(api, 'api', withoutSignIn(everyFeature))
    await applyLanguages(api, ['en', 'pt-BR'], true)

    const entries = await readdir(api, { withFileTypes: true, recursive: true })
    const texts = await Promise.all(
      entries
        .filter((entry) => entry.isFile() && /\.(tsx?|json|md|example)$/.test(entry.name))
        .map((entry) => readFile(join(entry.parentPath, entry.name), 'utf8')),
    )
    const text = texts.join('\n')
    const pkg = JSON.parse(await readFile(join(api, 'package.json'), 'utf8'))

    expect(await readdir(join(api, 'src/domain'))).toEqual(['shared'])
    expect(await readdir(join(api, 'migrations'))).toEqual(['package.json'])
    expect(existsSync(join(api, 'src/infra/database/mikroorm/entities'))).toBe(false)
    expect(existsSync(join(api, 'src/infra/http/hooks/locale.hook.ts'))).toBe(true)
    expect(Object.keys(pkg.dependencies)).not.toContain('@fastify/cookie')
    expect(Object.keys(pkg.dependencies)).not.toContain('jose')
    expect(Object.keys(pkg.scripts)).not.toContain('user:create-admin')
    expect(text).not.toContain('lore:')
    expect(text).not.toMatch(
      /@\/domain\/(auth|users)|\b[A-Z]\w*Schema\b|JWT_SECRET|WORKER_TOKEN|\/api\/auth/,
    )
    // What a basic API has instead: the token its first API calls it with, registered before every route.
    const app = await readFile(join(api, 'src/infra/http/app.ts'), 'utf8')

    expect(app).toContain(
      "import { registerServiceToken } from '@/infra/http/hooks/service-token.hook'\n",
    )
    expect(app).toContain('\n  registerServiceToken(app, env.SERVICE_TOKEN)\n')
    expect(existsSync(join(api, 'test/infra/http/hooks/service-token.hook.spec.ts'))).toBe(true)
    expect(await readFile(join(api, 'src/infra/config/env.ts'), 'utf8')).toContain(
      '  SERVICE_TOKEN: z.string().min(32).optional(),\n',
    )
  })

  it('leaves the first API without the token a basic API is called with', async () => {
    const root = await mkdtemp(join(tmpdir(), 'lore-first-'))
    const api = join(root, 'api')

    onTestFinished(() => rm(root, { recursive: true, force: true }))
    await copyTemplate(templates, 'api', api)
    await applyFeatures(api, 'api', everyFeature)

    expect(existsSync(join(api, 'src/infra/http/hooks/service-token.hook.ts'))).toBe(false)
    expect(existsSync(join(api, 'src/infra/http/bearer.ts'))).toBe(true)
    for (const file of ['src/infra/http/app.ts', 'src/infra/config/env.ts', '.env.example']) {
      expect(await readFile(join(api, file), 'utf8')).not.toMatch(
        /SERVICE_TOKEN|registerServiceToken/,
      )
    }
  })
})

describe('the markers in the templates', () => {
  // A marker at the end of a line cuts that line alone. On the last line of an import or a call split over several,
  // it would cut the closing line and leave the rest broken, in a project nobody generated in this repository.
  it('end only lines that stand on their own', async () => {
    const entries = await readdir(templates, { withFileTypes: true, recursive: true })
    const files = entries.filter(
      (entry) =>
        entry.isFile() &&
        /\.(tsx?|example)$/.test(entry.name) &&
        !entry.parentPath.includes('node_modules'),
    )

    for (const entry of files) {
      const path = join(entry.parentPath, entry.name)
      const lines = (await readFile(path, 'utf8')).split('\n')

      for (const line of lines.filter((each) => /(\/\/|#) lore:[a-z-]+$/.test(each))) {
        expect(/^\s*[}\])]/.test(line), `${path}: ${line.trim()}`).toBe(false)
      }
    }
  })
})

describe('the cut lists', () => {
  // A path that no longer exists would be cut from nothing, and what it named would ship without its feature.
  it('name only paths the templates have', () => {
    for (const [feature, spec] of Object.entries(FEATURES)) {
      for (const [type, paths] of Object.entries(spec.files)) {
        for (const path of paths ?? []) {
          expect(existsSync(join(templates, type, path)), `${feature}: ${type}/${path}`).toBe(true)
        }
      }
    }
  })
})

describe('generate with social sign-in', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function workspace(types: ('api' | 'web' | 'mobile')[], social: ('google' | 'apple')[]) {
    root = await mkdtemp(join(tmpdir(), 'lore-social-'))
    const target = join(root, 'acme')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'acme',
        types,
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: true,
        languages: ['en'],
        mcp: false,
        signIn: ['password'],
        email: false,
        social,
      },
    })

    return target
  }

  it('keeps the provider chosen, cuts the other, and sends the app back by its own scheme', async () => {
    const target = await workspace(['api', 'web', 'mobile'], ['google'])
    const env = await readFile(join(target, 'apps/api/.env'), 'utf8')
    const adapter = await readFile(
      join(target, 'apps/api/src/infra/social/openid-identity-providers.adapter.ts'),
      'utf8',
    )
    const buttons = await readFile(
      join(target, 'apps/web/src/features/auth/social-buttons.tsx'),
      'utf8',
    )
    const webMessages = await readFile(join(target, 'apps/web/src/i18n/messages/en.ts'), 'utf8')

    expect(await readmes(target)).toContain('/api/auth/social/<provider>')
    expect(await readmes(target)).not.toMatch(/lore:|\[mail\] to/)
    expect(env).toMatch(/^MOBILE_APP_SCHEME=acme$/m)
    expect(env).toContain('GOOGLE_CLIENT_ID')
    expect(env).not.toContain('APPLE_')
    expect(adapter).toContain("case 'google'")
    expect(adapter).not.toContain("case 'apple'")
    expect(buttons).toContain('messages.auth.social.google')
    expect(buttons).not.toContain('messages.auth.social.apple')
    expect(webMessages).toContain('Continue with Google')
    expect(webMessages).not.toContain('Continue with Apple')
    expect(await migrations(target)).toHaveLength(3)

    // The mobile app keeps Google's own sheet and its stand-in for tests, and nothing of Apple's.
    const mobile = (path: string) => readFile(join(target, 'apps/mobile', path), 'utf8')

    expect(await mobile('app.config.ts')).toContain('@react-native-google-signin/google-signin')
    expect(await mobile('app.config.ts')).not.toMatch(/expo-apple-authentication|lore:/)
    expect(await mobile('jest.config.js')).toContain('google-sign-in.ts')
    expect(await mobile('package.json')).not.toContain('expo-apple-authentication')
    expect(await mobile('src/features/auth/native-sign-in.ts')).not.toContain('Apple')
  })

  it('leaves no mobile scheme without a mobile app, and nothing social without the answer', async () => {
    const withWeb = await workspace(['api', 'web'], ['apple'])

    expect(await readFile(join(withWeb, 'apps/api/.env'), 'utf8')).not.toContain(
      'MOBILE_APP_SCHEME',
    )
    await rm(root, { recursive: true, force: true })

    const without = await workspace(['api', 'web'], [])
    const env = await readFile(join(without, 'apps/api/.env.example'), 'utf8')

    expect(env).not.toMatch(/MOBILE_APP_SCHEME|GOOGLE_|APPLE_|lore:/)
    expect(await readmes(without)).not.toMatch(/lore:|\/api\/auth\/social/)
    expect(existsSync(join(without, 'apps/api/src/infra/social'))).toBe(false)
    expect(existsSync(join(without, 'apps/web/src/features/auth/social-buttons.tsx'))).toBe(false)
    expect(await readFile(join(without, 'apps/api/package.json'), 'utf8')).not.toContain(
      'openid-client',
    )
  })
})

describe('generate with email', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('tells every README where the code is read, and the alone API too', async () => {
    root = await mkdtemp(join(tmpdir(), 'lore-email-'))
    const answers = {
      multiTenant: false,
      multiLanguage: true,
      languages: ['en' as const],
      mcp: false,
      signIn: ['password' as const],
      email: true,
      social: [],
    }

    await generate({
      templates,
      knowledge,
      target: join(root, 'acme'),
      install: false,
      answers: {
        ...answers,
        name: 'acme',
        types: ['api', 'web', 'mobile'],
        architecture: 'monorepo',
      },
    })
    await generate({
      templates,
      knowledge,
      target: join(root, 'solo'),
      install: false,
      answers: { ...answers, name: 'solo', types: ['api'], architecture: 'alone' },
    })

    for (const readme of [
      'acme/README.md',
      'acme/apps/api/README.md',
      'acme/apps/web/README.md',
      'acme/apps/mobile/README.md',
      'solo/README.md',
    ]) {
      const text = await readFile(join(root, readme), 'utf8')

      expect(text, readme).toContain('`[mail] to`')
      expect(text, readme).not.toMatch(/lore:|\n\n\n/)
    }
  })
})

describe('generate by how people sign in', () => {
  let root: string

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function workspace(signIn: ('password' | 'email-code' | 'phone-code')[], email = false) {
    root = await mkdtemp(join(tmpdir(), 'lore-sign-in-'))
    const target = join(root, 'acme')

    await generate({
      templates,
      knowledge,
      target,
      install: false,
      answers: {
        name: 'acme',
        types: ['api', 'web', 'mobile'],
        architecture: 'monorepo',
        multiTenant: false,
        multiLanguage: true,
        languages: ['en'],
        mcp: false,
        signIn,
        email,
        social: [],
      },
    })

    return target
  }

  async function sources(target: string): Promise<string> {
    const entries = await readdir(join(target, 'apps'), { withFileTypes: true, recursive: true })
    const texts = await Promise.all(
      entries
        .filter((entry) => entry.isFile() && /\.(tsx?|json|md)$/.test(entry.name))
        .map((entry) => readFile(join(entry.parentPath, entry.name), 'utf8')),
    )

    return texts.join('\n')
  }

  it('leaves out every password, its column, its package and its screens, signing in by code', async () => {
    const target = await workspace(['email-code'])
    const text = await sources(target)

    expect(
      existsSync(join(target, 'apps/api/src/infra/http/controllers/password.controller.ts')),
    ).toBe(false)
    expect(
      existsSync(join(target, 'apps/api/src/infra/http/controllers/email-code.controller.ts')),
    ).toBe(true)
    expect(existsSync(join(target, 'apps/web/src/routes/sign-up.tsx'))).toBe(false)
    expect(existsSync(join(target, 'apps/web/src/features/auth/code-sign-in-form.tsx'))).toBe(true)
    expect(existsSync(join(target, 'apps/mobile/src/app/(auth)/sign-up.tsx'))).toBe(false)
    expect(await migrations(target)).not.toContainEqual(
      expect.stringContaining('add_user_password'),
    )
    expect(text).not.toContain('lore:')
    expect(text).not.toContain('passwordHash')
    expect(text).not.toContain('@node-rs/argon2')
    expect(await readFile(join(target, '.lore/features/auth/api/auth.md'), 'utf8')).not.toMatch(
      /Argon2|lore:/,
    )
    expect(await readFile(join(target, '.lore/features/email/api/codes.md'), 'utf8')).not.toContain(
      'reset-password',
    )
    expect(JSON.parse(await readFile(join(target, '.lore/config.json'), 'utf8'))).toMatchObject({
      signIn: ['email-code'],
    })
  })

  it('leaves out every code without email-code or email, and the email area with them', async () => {
    const target = await workspace(['password'])
    const text = await sources(target)

    expect(
      existsSync(join(target, 'apps/api/src/domain/auth/entities/one-time-code.entity.ts')),
    ).toBe(false)
    expect(existsSync(join(target, 'apps/web/src/features/auth/code-sign-in-form.tsx'))).toBe(false)
    expect(existsSync(join(target, 'apps/web/src/features/forms/use-cooldown.ts'))).toBe(false)
    expect(existsSync(join(target, '.lore/email'))).toBe(false)
    expect(text).not.toContain('lore:')
    expect(text).not.toContain('one-time-code')
  })

  it('keeps both, the code leading on the sign-in page', async () => {
    const target = await workspace(['password', 'email-code'], true)
    const page = await readFile(join(target, 'apps/web/src/routes/sign-in.tsx'), 'utf8')

    expect(page).toContain('code={<CodeSignInForm')
    expect(page).toContain('password={<SignInForm')
    expect(await readFile(join(target, '.lore/features/email/api/codes.md'), 'utf8')).toMatch(
      /reset-password[\s\S]*`sign-in`/,
    )
  })

  it('signs in by phone alone: no mail, no email area, the codes and the phone kept', async () => {
    const target = await workspace(['phone-code'])
    const text = await sources(target)

    expect(
      existsSync(join(target, 'apps/api/src/infra/http/controllers/phone-code.controller.ts')),
    ).toBe(true)
    expect(existsSync(join(target, 'apps/api/src/domain/auth/ports/mailer.port.ts'))).toBe(false)
    expect(existsSync(join(target, 'apps/web/src/features/auth/code-sign-in-form.tsx'))).toBe(true)
    expect(await migrations(target)).toContainEqual(expect.stringContaining('add_user_phone'))
    expect(existsSync(join(target, '.lore/features/codes/api/codes.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/features/phone/api/text-messages.md'))).toBe(true)
    expect(existsSync(join(target, '.lore/email'))).toBe(false)
    expect(text).not.toContain('lore:')
    expect(text).not.toContain('biome-ignore format: one member a line')
    expect(text).not.toContain('requestSignInCode')
    expect(await readFile(join(target, 'apps/api/.env.example'), 'utf8')).toContain(
      'SMS_COUNTRIES=US',
    )
  })
})

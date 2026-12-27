import { existsSync } from 'node:fs'
import { readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'
import type { App, Template } from './apps.ts'
import { setJsonc } from './jsonc.ts'

// What a project may leave out. The templates ship with every one of them; a project that answered no receives the
// template without it: these files deleted, these dependencies and scripts removed, and every line or block marked
// `// lore:<feature>` cut, READMEs included. A feature a template does not list has nothing to cut there.
export const FEATURE_NAMES = [
  'sign-in',
  'basic-api',
  'mcp',
  'password',
  'email-code',
  'phone-code',
  'code-sign-in',
  'codes',
  'mail',
  'sms',
  'contact',
  'email',
  'social',
  'google',
  'apple',
  'multi-language',
  'single-language',
  'multi-tenant',
  'sign-up',
  'self-deletion',
  'staff',
] as const

export type Feature = (typeof FEATURE_NAMES)[number]

export type Enabled = Record<Feature, boolean>

export const SOCIAL_PROVIDERS = ['google', 'apple'] as const

export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]

// How a person signs in: any of them, at least one.
export const SIGN_IN_METHODS = ['password', 'email-code', 'phone-code'] as const

export type SignInMethod = (typeof SIGN_IN_METHODS)[number]

export const NONE: Enabled = Object.fromEntries(
  FEATURE_NAMES.map((feature) => [feature, false]),
) as Enabled

export function enabledFor(answers: {
  mcp: boolean
  signIn: SignInMethod[]
  email: boolean
  social: SocialProvider[]
  multiLanguage: boolean
  multiTenant: boolean
  accounts?: 'self' | 'staff'
}): Enabled {
  const staff = answers.accounts === 'staff'

  const emailCode = answers.signIn.includes('email-code')
  const phoneCode = answers.signIn.includes('phone-code')

  return {
    // Every project's first API signs people in; only a basic API, after it, goes without (withoutSignIn).
    'sign-in': true,
    // What only a basic API has instead: the token its first API calls it with.
    'basic-api': false,
    mcp: answers.mcp,
    password: answers.signIn.includes('password'),
    'email-code': emailCode,
    'phone-code': phoneCode,
    // What more than one feature shares is enabled by any of them.
    'code-sign-in': emailCode || phoneCode,
    codes: answers.email || emailCode || phoneCode,
    mail: answers.email || emailCode,
    sms: phoneCode,
    contact: answers.email || emailCode || phoneCode,
    email: answers.email,
    social: answers.social.length > 0,
    google: answers.social.includes('google'),
    apple: answers.social.includes('apple'),
    // A project speaks its languages from messages, or one language written where it is shown: each has what the
    // other does not.
    'multi-language': answers.multiLanguage,
    'single-language': !answers.multiLanguage,
    'multi-tenant': answers.multiTenant,
    // Staff open the accounts and close them: nobody signs up, and nobody deletes their own.
    'sign-up': answers.signIn.includes('password') && !staff,
    'self-deletion': !staff,
    staff,
  }
}

// What rests on signing in: every feature but the languages and the tenancy, which stay the project's, and what a
// basic API has instead.
const RESTS_ON_SIGN_IN = FEATURE_NAMES.filter(
  (feature) =>
    !['basic-api', 'multi-language', 'single-language', 'multi-tenant'].includes(feature),
)

// A basic API, an API after a project's first: the template with sign-in cut, and everything that rests on it, and
// the token its first API calls it with in their place.
export function withoutSignIn(enabled: Enabled): Enabled {
  return {
    ...enabled,
    ...Object.fromEntries(RESTS_ON_SIGN_IN.map((feature) => [feature, false])),
    'basic-api': true,
  }
}

// What one app of the project receives: the project's features, but an API after the first is a basic API.
export function enabledForApp(enabled: Enabled, apps: App[], app: App): Enabled {
  const [first] = apps.filter((each) => each.type === 'api')

  return app.type === 'api' && first !== undefined && first.name !== app.name
    ? withoutSignIn(enabled)
    : enabled
}

type Spec = {
  files: Partial<Record<Template, string[]>>
  dependencies: Partial<Record<Template, string[]>>
  // A package.json script that runs one of the files above.
  scripts?: Partial<Record<Template, string[]>>
}

export const FEATURES: Record<Feature, Spec> = {
  // Signing in, and what every way in shares: the accounts and their profiles, the sessions and the tokens that carry
  // them, the routes that need a person, the internal routes a worker calls, and their tables. The features below
  // rest on it and go with it, so only what none of them lists is listed here.
  'sign-in': {
    files: {
      api: [
        'src/domain/auth',
        'src/domain/users',
        'src/infra/auth',
        'src/infra/di/auth.di.ts',
        'src/infra/di/users.di.ts',
        'src/infra/database/mikroorm/entities/profile.schema.ts',
        'src/infra/database/mikroorm/entities/session.schema.ts',
        'src/infra/database/mikroorm/entities/user.schema.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-profile.repository.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-session.repository.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-user.repository.ts',
        'src/infra/http/controllers/auth.controller.ts',
        'src/infra/http/controllers/internal.controller.ts',
        'src/infra/http/controllers/users.controller.ts',
        'src/infra/http/hooks/auth.hook.ts',
        'src/infra/http/hooks/origin.hook.ts',
        'src/infra/http/session-delivery.ts',
        'migrations/Migration20261005111545_create_user_profile_session.ts',
        'test/domain/auth',
        'test/domain/users',
        'test/infra/auth',
        'test/infra/database/mikroorm/repositories/mikroorm-profile.repository.spec.ts',
        'test/infra/database/mikroorm/repositories/mikroorm-session.repository.spec.ts',
        'test/infra/database/mikroorm/repositories/mikroorm-user.repository.spec.ts',
        'test/infra/database/mikroorm/transactions/mikroorm-transaction-manager.spec.ts',
        'test/infra/http/controllers/auth.controller.spec.ts',
        'test/infra/http/controllers/internal.controller.spec.ts',
        'test/infra/http/controllers/users.controller.spec.ts',
        'test/support/factories',
        'test/support/fakes/auth-fakes.ts',
        'test/support/fakes/fake-access-tokens.ts',
        'test/support/fakes/fake-opaque-tokens.ts',
        'test/support/fakes/in-memory-profile.repository.ts',
        'test/support/fakes/in-memory-session.repository.ts',
        'test/support/fakes/in-memory-user.repository.ts',
      ],
    },
    dependencies: { api: ['@fastify/cookie', 'jose'] },
  },
  // The API's MCP is its server and the OAuth authorization server that issues its tokens, with the table that
  // holds an authorization in a migration of its own, so a project without MCP never creates it.
  // Only a basic API's: the hook that answers 404 under /api without SERVICE_TOKEN. What registers it is written in
  // the template commented out, as a project of one language's part is, and a basic API receives it as code.
  'basic-api': {
    files: {
      api: [
        'src/infra/http/hooks/service-token.hook.ts',
        'test/infra/http/hooks/service-token.hook.spec.ts',
      ],
    },
    dependencies: {},
  },
  mcp: {
    files: {
      api: [
        'src/infra/mcp',
        'src/domain/oauth',
        'src/infra/oauth',
        'src/infra/di/oauth.di.ts',
        'src/infra/http/fetch-bridge.ts',
        'src/infra/http/controllers/mcp.controller.ts',
        'src/infra/http/controllers/oauth.controller.ts',
        'src/infra/database/mikroorm/entities/authorization.schema.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-authorization.repository.ts',
        'migrations/Migration20261005111547_create_authorization.ts',
        'test/domain/oauth',
        'test/infra/oauth',
        'test/infra/http/controllers/mcp.controller.spec.ts',
      ],
      'web-vite': [
        'src/features/oauth',
        'src/routes/_authenticated/consent.tsx',
        'test/features/oauth',
      ],
      'web-next': [
        'src/features/oauth',
        'src/app/[locale]/(signed-in)/consent',
        'test/features/oauth',
      ],
      'web-astro': [
        'src/features/oauth',
        'src/pages/consent.astro',
        'src/pages/[locale]/consent.astro',
        'test/features/oauth',
      ],
    },
    dependencies: {
      api: ['@modelcontextprotocol/client', '@modelcontextprotocol/server'],
      'web-vite': [],
      'web-next': [],
      'web-astro': [],
    },
  },
  // A password: the account created with one and signed into with it, its column in a migration of its own.
  password: {
    files: {
      api: [
        'src/domain/auth/dto/change-password.dto.ts',
        'src/domain/auth/dto/sign-in.dto.ts',
        'src/domain/auth/dto/sign-up.dto.ts',
        'src/domain/auth/errors/invalid-credentials.error.ts',
        'src/domain/auth/errors/invalid-current-password.error.ts',
        'src/domain/auth/errors/password-unchanged.error.ts',
        'src/domain/auth/ports/password-hasher.port.ts',
        'src/domain/auth/use-cases/change-password.use-case.ts',
        'src/domain/auth/use-cases/sign-in.use-case.ts',
        'src/domain/auth/use-cases/sign-up.use-case.ts',
        'src/infra/auth/argon2-password-hasher.adapter.ts',
        'src/infra/http/controllers/password.controller.ts',
        'migrations/Migration20261005111546_add_user_password.ts',
        'test/domain/auth/use-cases/change-password.use-case.spec.ts',
        'test/domain/auth/use-cases/sign-in.use-case.spec.ts',
        'test/domain/auth/use-cases/sign-up.use-case.spec.ts',
        'test/infra/auth/argon2-password-hasher.adapter.spec.ts',
        'test/infra/http/controllers/password.controller.spec.ts',
        'test/support/fakes/fake-password-hasher.ts',
      ],
      'web-vite': [
        'src/features/auth/sign-in-form.tsx',
        'src/features/auth/sign-up-form.tsx',
        'src/features/profile/password-form.tsx',
        'src/routes/sign-up.tsx',
        'test/features/auth/password.spec.tsx',
        'test/features/profile/password-form.spec.tsx',
        'test/support/with-password.ts',
      ],
      'web-next': [
        'src/features/auth/sign-in-form.tsx',
        'src/features/auth/sign-up-form.tsx',
        'src/features/profile/password-form.tsx',
        'src/app/[locale]/(auth)/sign-up',
        'test/features/auth/password.spec.tsx',
        'test/features/profile/password-form.spec.tsx',
      ],
      'web-astro': [
        'src/features/auth/sign-in-form.tsx',
        'src/features/auth/sign-up-form.tsx',
        'src/features/profile/password-form.tsx',
        'src/pages/[locale]/sign-up.astro',
        'test/features/auth/password.spec.tsx',
        'test/features/profile/password-form.spec.tsx',
      ],
      mobile: [
        'src/features/auth/sign-in-form.tsx',
        'src/features/auth/sign-up-form.tsx',
        'src/features/profile/password-form.tsx',
        'src/app/(auth)/sign-up.tsx',
        'test/features/auth/password.spec.tsx',
        'test/features/profile/password-form.spec.tsx',
      ],
    },
    dependencies: { api: ['@node-rs/argon2'] },
  },
  // A person opening their own account with a password. Staff open them instead (`--accounts staff`).
  'sign-up': {
    files: {
      api: [
        'src/domain/auth/dto/sign-up.dto.ts',
        'src/domain/auth/use-cases/sign-up.use-case.ts',
        'test/domain/auth/use-cases/sign-up.use-case.spec.ts',
      ],
      'web-vite': ['src/features/auth/sign-up-form.tsx', 'src/routes/sign-up.tsx'],
      'web-next': ['src/features/auth/sign-up-form.tsx', 'src/app/[locale]/(auth)/sign-up'],
      'web-astro': ['src/features/auth/sign-up-form.tsx', 'src/pages/[locale]/sign-up.astro'],
      mobile: ['src/features/auth/sign-up-form.tsx', 'src/app/(auth)/sign-up.tsx'],
    },
    dependencies: {},
  },
  // A person deleting their own account. Staff disable it instead.
  'self-deletion': {
    files: {
      api: [
        'src/domain/auth/use-cases/delete-account.use-case.ts',
        'src/domain/users/use-cases/delete-profile.use-case.ts',
        'test/infra/http/controllers/account-deletion.controller.spec.ts',
      ],
      'web-vite': [
        'src/features/profile/delete-account.tsx',
        'test/features/profile/delete-account.spec.tsx',
      ],
      'web-next': [
        'src/features/profile/delete-account.tsx',
        'test/features/profile/delete-account.spec.tsx',
      ],
      'web-astro': [
        'src/features/profile/delete-account.tsx',
        'test/features/profile/delete-account.spec.tsx',
      ],
      mobile: [
        'src/features/profile/delete-account.tsx',
        'test/features/profile/delete-account.spec.tsx',
      ],
    },
    dependencies: {},
  },
  // Accounts the staff open, with roles, temporary passwords and disabling (`--accounts staff`), the user's columns
  // for them in a migration of their own, and the command that makes an admin.
  staff: {
    files: {
      api: [
        'src/domain/auth/dto/create-user.dto.ts',
        'src/domain/auth/dto/list-users.dto.ts',
        'src/domain/auth/dto/update-user.dto.ts',
        'src/domain/auth/dto/user-response.dto.ts',
        'src/domain/auth/errors/not-permitted.error.ts',
        'src/domain/auth/errors/own-access.error.ts',
        'src/domain/auth/errors/password-change-required.error.ts',
        'src/domain/auth/errors/user-not-found.error.ts',
        'src/domain/auth/ports/temporary-passwords.port.ts',
        'src/domain/auth/services/user-summary.service.ts',
        'src/domain/auth/use-cases/create-user.use-case.ts',
        'src/domain/auth/use-cases/list-users.use-case.ts',
        'src/domain/auth/use-cases/reset-user-password.use-case.ts',
        'src/domain/auth/use-cases/update-user.use-case.ts',
        'src/domain/users/use-cases/find-profiles.use-case.ts',
        'src/infra/auth/crypto-temporary-passwords.adapter.ts',
        'src/infra/cli',
        'src/infra/http/controllers/staff.controller.ts',
        'migrations/Migration20261005111551_add_user_staff.ts',
        'test/domain/auth/use-cases/staff.use-case.spec.ts',
        'test/infra/auth/crypto-temporary-passwords.adapter.spec.ts',
        'test/infra/http/controllers/staff.controller.spec.ts',
      ],
      'web-vite': [
        'src/api-contract/users.ts',
        'src/features/auth/temporary-password-form.tsx',
        'src/features/users',
        'src/routes/change-password.tsx',
        'src/routes/_authenticated/users.tsx',
        'test/features/auth/temporary-password.spec.tsx',
        'test/features/users',
      ],
      'web-next': [
        'src/api-contract/users.ts',
        'src/features/auth/temporary-password-form.tsx',
        'src/features/users',
        'src/app/[locale]/(signed-in)/users',
        'test/features/auth/temporary-password.spec.tsx',
        'test/features/users',
      ],
      'web-astro': [
        'src/api-contract/users.ts',
        'src/features/auth/temporary-password-form.tsx',
        'src/features/users',
        'src/pages/[locale]/users.astro',
        'test/features/auth/temporary-password.spec.tsx',
        'test/features/users',
      ],
      mobile: [
        'src/api-contract/users.ts',
        'src/features/auth/temporary-password-form.tsx',
        'test/features/auth/temporary-password.spec.tsx',
      ],
    },
    dependencies: {},
    scripts: { api: ['user:create-admin'] },
  },
  // One-time codes, whatever they are for: the table, its limits, and the keyed digest, in a migration of their own.
  codes: {
    files: {
      api: [
        'src/domain/auth/entities/one-time-code.entity.ts',
        'src/domain/auth/ports/one-time-codes.port.ts',
        'src/domain/auth/repositories/one-time-code.repository.ts',
        'src/domain/auth/errors/invalid-code.error.ts',
        'src/domain/auth/errors/too-many-codes.error.ts',
        'src/domain/auth/use-cases/issue-code.use-case.ts',
        'src/infra/codes',
        'src/infra/di/codes.di.ts',
        'src/infra/database/mikroorm/entities/one-time-code.schema.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-one-time-code.repository.ts',
        'migrations/Migration20261005111549_create_one_time_code.ts',
        'test/infra/codes',
        'test/infra/database/mikroorm/repositories/mikroorm-one-time-code.repository.spec.ts',
        'test/support/fakes/fake-one-time-codes.ts',
        'test/support/fakes/in-memory-one-time-code.repository.ts',
      ],
      'web-vite': ['src/features/forms/use-cooldown.ts'],
      'web-next': ['src/features/forms/use-cooldown.ts'],
      'web-astro': ['src/features/forms/use-cooldown.ts'],
      mobile: ['src/features/forms/use-cooldown.ts'],
    },
    dependencies: {},
  },
  // Mail: the Mailer port and the adapter that logs it, for whatever sends a code by email, and changing the email
  // of an account, which is proved by one.
  mail: {
    files: {
      api: [
        'src/domain/auth/ports/mailer.port.ts',
        'src/domain/auth/dto/email-request.dto.ts',
        'src/domain/auth/dto/email-change.dto.ts',
        'src/domain/auth/use-cases/request-email-change.use-case.ts',
        'src/domain/auth/use-cases/change-email.use-case.ts',
        'src/infra/email',
        'src/infra/http/controllers/email-change.controller.ts',
        'test/infra/http/controllers/email-change.controller.spec.ts',
        'test/support/fakes/fake-mailer.ts',
        'src/domain/auth/mail-html.ts',
        'test/domain/auth/mail-html.spec.ts',
        'test/infra/email',
      ],
    },
    // Amazon SES, which sends once MAIL_FROM is set.
    dependencies: { api: ['@aws-sdk/client-sesv2'] },
  },
  // Verification and password reset of a password account, by a code sent through the Mailer port.
  email: {
    files: {
      api: [
        'src/domain/auth/errors/email-not-verified.error.ts',
        'src/domain/auth/dto/verify-email.dto.ts',
        'src/domain/auth/dto/reset-password.dto.ts',
        'src/domain/auth/use-cases/request-email-verification.use-case.ts',
        'src/domain/auth/use-cases/verify-email.use-case.ts',
        'src/domain/auth/use-cases/request-password-reset.use-case.ts',
        'src/domain/auth/use-cases/reset-password.use-case.ts',
        'src/infra/http/controllers/auth-email.controller.ts',
        'test/domain/auth/use-cases/email.use-case.spec.ts',
        'test/infra/http/controllers/auth-email.controller.spec.ts',
      ],
      'web-vite': [
        'src/features/auth/verify-email-form.tsx',
        'src/features/auth/forgot-password-form.tsx',
        'src/features/auth/reset-password-form.tsx',
        'src/routes/verify-email.tsx',
        'src/routes/forgot-password.tsx',
        'src/routes/reset-password.tsx',
        'test/features/auth/email-flows.spec.tsx',
      ],
      'web-next': [
        'src/features/auth/verify-email-form.tsx',
        'src/features/auth/forgot-password-form.tsx',
        'src/features/auth/reset-password-form.tsx',
        'src/app/[locale]/(auth)/verify-email',
        'src/app/[locale]/(auth)/forgot-password',
        'src/app/[locale]/(auth)/reset-password',
        'test/features/auth/email-flows.spec.tsx',
      ],
      'web-astro': [
        'src/features/auth/verify-email-form.tsx',
        'src/features/auth/forgot-password-form.tsx',
        'src/features/auth/reset-password-form.tsx',
        'src/pages/[locale]/verify-email.astro',
        'src/pages/[locale]/forgot-password.astro',
        'src/pages/[locale]/reset-password.astro',
        'test/features/auth/email-flows.spec.tsx',
      ],
      mobile: [
        'src/features/auth/verify-email-form.tsx',
        'src/features/auth/forgot-password-form.tsx',
        'src/features/auth/reset-password-form.tsx',
        'src/app/(auth)/verify-email.tsx',
        'src/app/(auth)/forgot-password.tsx',
        'src/app/(auth)/reset-password.tsx',
        'test/features/auth/email-flows.spec.tsx',
      ],
    },
    dependencies: {},
  },
  // Sign-in by a code sent to an email address, which creates the account the first time.
  'email-code': {
    files: {
      api: [
        'src/domain/auth/dto/email-sign-in.dto.ts',
        'src/domain/auth/use-cases/request-sign-in-code.use-case.ts',
        'src/domain/auth/use-cases/sign-in-with-code.use-case.ts',
        'src/infra/http/controllers/email-code.controller.ts',
        'test/domain/auth/use-cases/email-code.use-case.spec.ts',
        'test/infra/http/controllers/email-code.controller.spec.ts',
      ],
    },
    dependencies: {},
  },
  // Sign-in by a code texted to a mobile number, read as E.164 and sent only to the countries in SMS_COUNTRIES.
  'phone-code': {
    files: {
      api: [
        'src/domain/auth/dto/phone-request.dto.ts',
        'src/domain/auth/dto/phone-sign-in.dto.ts',
        'src/domain/auth/errors/invalid-phone.error.ts',
        'src/domain/auth/ports/phone-numbers.port.ts',
        'src/domain/auth/use-cases/request-phone-code.use-case.ts',
        'src/domain/auth/use-cases/sign-in-with-phone-code.use-case.ts',
        'src/infra/sms',
        'src/infra/http/controllers/phone-code.controller.ts',
        'migrations/Migration20261005111548_add_user_phone.ts',
        'test/domain/auth/use-cases/phone-code.use-case.spec.ts',
        'test/infra/http/controllers/phone-code.controller.spec.ts',
        'test/infra/sms',
      ],
    },
    dependencies: { api: ['libphonenumber-js'] },
  },
  // Signing in by a code, whichever channels it goes by: the screens, and the agreed codes a store reviewer uses.
  'code-sign-in': {
    files: {
      api: ['src/domain/auth/ports/review-sign-ins.port.ts', 'src/infra/review'],
      'web-vite': ['src/features/auth/code-sign-in-form.tsx', 'test/features/auth/code.spec.tsx'],
      'web-next': ['src/features/auth/code-sign-in-form.tsx', 'test/features/auth/code.spec.tsx'],
      'web-astro': ['src/features/auth/code-sign-in-form.tsx', 'test/features/auth/code.spec.tsx'],
      mobile: ['src/features/auth/code-sign-in-form.tsx', 'test/features/auth/code.spec.tsx'],
    },
    dependencies: {},
  },
  // Changing the email or the phone of an account, on the clients: whichever of the two the project sends codes by.
  contact: {
    files: {
      'web-vite': [
        'src/api-contract/contact.ts',
        'src/features/profile/contact-form.tsx',
        'test/features/profile/contact-form.spec.tsx',
      ],
      'web-next': [
        'src/api-contract/contact.ts',
        'src/features/profile/contact-form.tsx',
        'test/features/profile/contact-form.spec.tsx',
      ],
      'web-astro': [
        'src/api-contract/contact.ts',
        'src/features/profile/contact-form.tsx',
        'test/features/profile/contact-form.spec.tsx',
      ],
      mobile: [
        'src/api-contract/contact.ts',
        'src/features/profile/contact-form.tsx',
        'test/features/profile/contact-form.spec.tsx',
      ],
    },
    dependencies: {},
  },
  // Text messages: the TextMessages port and the adapter that logs it, and changing the phone of an account.
  sms: {
    files: {
      api: [
        'src/domain/auth/ports/text-messages.port.ts',
        'src/domain/auth/dto/phone-change.dto.ts',
        'src/domain/auth/use-cases/request-phone-change.use-case.ts',
        'src/domain/auth/use-cases/change-phone.use-case.ts',
        'src/infra/sms/log-text-messages.adapter.ts',
        'src/infra/http/controllers/phone-change.controller.ts',
        'test/infra/http/controllers/phone-change.controller.spec.ts',
        'test/support/fakes/fake-text-messages.ts',
      ],
    },
    dependencies: {},
  },
  // Sign-in with a provider: the OpenID adapter, the trip there and back, and the identities it links, with their
  // tables in a migration of their own. Google is cut by its markers alone.
  social: {
    files: {
      api: [
        'src/domain/auth/entities/identity.entity.ts',
        'src/domain/auth/entities/social-sign-in.entity.ts',
        'src/domain/auth/ports/identity-providers.port.ts',
        'src/domain/auth/repositories/identity.repository.ts',
        'src/domain/auth/repositories/social-sign-in.repository.ts',
        'src/domain/auth/errors/provider-not-configured.error.ts',
        'src/domain/auth/errors/provider-email-unverified.error.ts',
        'src/domain/auth/errors/social-sign-in-failed.error.ts',
        'src/domain/auth/use-cases/link-identity.use-case.ts',
        'src/domain/auth/use-cases/start-social-sign-in.use-case.ts',
        'src/domain/auth/use-cases/complete-social-sign-in.use-case.ts',
        'src/domain/auth/use-cases/exchange-social-code.use-case.ts',
        'src/domain/auth/use-cases/sign-in-with-id-token.use-case.ts',
        'src/infra/social',
        'src/infra/di/social.di.ts',
        'src/infra/http/controllers/social.controller.ts',
        'src/infra/database/mikroorm/entities/identity.schema.ts',
        'src/infra/database/mikroorm/entities/social-sign-in.schema.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-identity.repository.ts',
        'src/infra/database/mikroorm/repositories/mikroorm-social-sign-in.repository.ts',
        'migrations/Migration20261005111550_create_identity_social_sign_in.ts',
        'test/domain/auth/use-cases/social.use-case.spec.ts',
        'test/infra/social',
        'test/infra/http/controllers/social.controller.spec.ts',
        'test/support/fakes/social-fakes.ts',
        'test/support/fake-oidc-server.ts',
      ],
      'web-vite': [
        'src/features/auth/social-buttons.tsx',
        'test/features/auth/social-buttons.spec.tsx',
      ],
      'web-next': [
        'src/features/auth/social-buttons.tsx',
        'test/features/auth/social-buttons.spec.tsx',
      ],
      'web-astro': [
        'src/features/auth/social-buttons.tsx',
        'test/features/auth/social-buttons.spec.tsx',
      ],
      mobile: [
        'src/features/auth/social-buttons.tsx',
        'src/features/auth/native-sign-in.ts',
        'test/features/auth/social-buttons.spec.tsx',
      ],
    },
    dependencies: { api: ['openid-client'] },
  },
  // Google's own sheet in the mobile app, which Jest needs a stand-in for.
  google: {
    files: { mobile: ['test/support/google-sign-in.ts'] },
    dependencies: { mobile: ['@react-native-google-signin/google-signin'] },
  },
  // Apple also confirms the deletion of an account that signs in with it, so the API can revoke the authorization,
  // and its own sheet in the iOS app takes a nonce from the API.
  apple: {
    files: {
      api: [
        'src/domain/auth/errors/provider-confirmation-required.error.ts',
        'src/domain/auth/use-cases/start-account-deletion.use-case.ts',
        'src/domain/auth/use-cases/resume-account-deletion.use-case.ts',
        'src/domain/auth/use-cases/issue-native-nonce.use-case.ts',
        'src/domain/auth/use-cases/delete-account-with-id-token.use-case.ts',
      ],
    },
    dependencies: { mobile: ['expo-apple-authentication'] },
  },
  // What finds a person's language and lets them change it. The messages themselves are written where they are
  // shown before they go (inline.ts), and so is every route under `[locale]`.
  'multi-language': {
    files: {
      api: [
        'src/infra/http/hooks/locale.hook.ts',
        'test/infra/http/hooks/locale.hook.spec.ts',
        'test/domain/users/entities/profile.entity.spec.ts',
      ],
      'web-vite': ['src/features/i18n'],
      'web-next': ['src/features/i18n', 'src/proxy.ts', 'test/proxy.spec.ts'],
      'web-astro': [
        'src/features/i18n',
        'src/layouts/language-redirect.astro',
        'src/pages/index.astro',
        'src/pages/sign-in.astro',
        'src/pages/consent.astro',
      ],
      // The provider reads the phone's languages through expo-localization, which goes with it.
      mobile: ['src/features/i18n', 'src/i18n/i18n.tsx', 'test/support/localization.ts'],
    },
    dependencies: { mobile: ['expo-localization'] },
  },
  'single-language': { files: {}, dependencies: {} },
  // Only what `.lore/` says of tenants: the templates are the same for one tenant or many.
  'multi-tenant': { files: {}, dependencies: {} },
}

// A feature, or a language of the project's: both are marked and cut the same way.
export function cutFeature(text: string, feature: string, keep: boolean, file = 'a file'): string {
  // Inside JSX a comment is written {/* … */}, in an env file with #, and in Markdown as <!-- … -->, so a block may
  // open and close any of these ways.
  const start = new RegExp(
    `^\\s*(// lore:${feature}|\\{/\\* lore:${feature} \\*/\\}|# lore:${feature}|<!-- lore:${feature} -->)$`,
  )
  const end = new RegExp(
    `^\\s*(// lore:end-${feature}|\\{/\\* lore:end-${feature} \\*/\\}|# lore:end-${feature}|<!-- lore:end-${feature} -->)$`,
  )
  // A marked import keeps its marker as a trailing comment, which the import sorter carries along.
  const marked = new RegExp(`\\s*(//|#) lore:${feature}$`)
  const kept: string[] = []
  let inBlock = false

  for (const line of text.split('\n')) {
    if (start.test(line)) {
      if (inBlock) {
        throw new Error(`${file} opens a lore:${feature} block inside another`)
      }
      inBlock = true
    } else if (end.test(line)) {
      if (!inBlock) {
        throw new Error(`${file} closes a lore:${feature} block it never opened`)
      }
      inBlock = false
    } else if (marked.test(line)) {
      if (keep) {
        kept.push(line.replace(marked, ''))
      }
    } else if (keep || !inBlock) {
      kept.push(line)
    }
  }

  if (inBlock) {
    throw new Error(`${file} leaves a lore:${feature} block open`)
  }

  return kept.join('\n')
}

// A union whose members a feature cuts keeps one member a line in the template, which only this comment holds
// against the formatter. A project has its features settled, so the comment goes and the formatter has its way.
const KEEP_MEMBERS =
  /^[ \t]*\/\/ biome-ignore format: one member a line, so cutting a feature cuts its own\n/gm

// What a project of one language has instead of a languages' part, and what a basic API has instead of sign-in, is
// written in the template commented out, so the template still compiles; such a project receives it as code.
const DORMANT = ['single-language', 'basic-api'] as const
const MARKER = /^\s*(\/\/ lore:[\w-]+|\{\/\* lore:[\w-]+ \*\/\})$/

export function openDormant(text: string, feature: (typeof DORMANT)[number]): string {
  const start = new RegExp(`^\\s*(// lore:${feature}|\\{/\\* lore:${feature} \\*/\\})$`)
  const end = new RegExp(`^\\s*(// lore:end-${feature}|\\{/\\* lore:end-${feature} \\*/\\})$`)
  let inBlock = false

  return text
    .split('\n')
    .map((line) => {
      if (start.test(line)) {
        inBlock = true
      } else if (end.test(line)) {
        inBlock = false
      } else if (inBlock && !MARKER.test(line)) {
        return line.replace(/^(\s*)\/\/ ?/, '$1').replace(/^(\s*)\{\/\* (.*) \*\/\}$/, '$1$2')
      }

      return line
    })
    .join('\n')
}

export function cutFeatures(text: string, enabled: Enabled, file = 'a file'): string {
  return FEATURE_NAMES.reduce(
    (current, feature) => cutFeature(current, feature, enabled[feature], file),
    text,
  ).replace(KEEP_MEMBERS, '')
}

async function sourceFiles(directory: string): Promise<string[]> {
  if (!existsSync(directory)) {
    return []
  }

  const entries = await readdir(directory, { withFileTypes: true, recursive: true })

  return (
    entries
      // An Astro page carries markers too, around the island a feature brings.
      .filter((entry) => entry.isFile() && /\.(tsx?|astro)$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name))
  )
}

// A file a feature takes away can leave its folder empty, and every empty one above it up to the app: Git does not
// keep an empty folder, so it would not survive a clone, and an editor shows it as if something lived there.
async function removeEmptyFolders(app: string, folder: string): Promise<void> {
  let current = folder

  while (
    current.startsWith(`${app}${sep}`) &&
    existsSync(current) &&
    (await readdir(current)).length === 0
  ) {
    await rmdir(current)
    current = dirname(current)
  }
}

export async function applyFeatures(
  app: string,
  template: Template,
  enabled: Enabled,
): Promise<void> {
  const sources = [
    ...(await sourceFiles(join(app, 'src'))),
    ...(await sourceFiles(join(app, 'test'))),
    // The settings a feature needs are cut with it, and so is what the README says about it.
    join(app, '.env.example'),
    join(app, 'README.md'),
    // A mobile app's native plugins, and the stand-ins its tests need for them.
    join(app, 'app.config.ts'),
    join(app, 'jest.config.js'),
  ]
  const manifest = join(app, 'package.json')
  let pkg = await readFile(manifest, 'utf8')
  const dropped: string[] = []

  for (const feature of FEATURE_NAMES) {
    if (enabled[feature]) {
      continue
    }

    for (const file of FEATURES[feature].files[template] ?? []) {
      await rm(join(app, file), { recursive: true, force: true })
      await removeEmptyFolders(app, dirname(join(app, file)))
    }

    for (const script of FEATURES[feature].scripts?.[template] ?? []) {
      pkg = setJsonc(pkg, ['scripts', script], undefined)
    }

    for (const dependency of FEATURES[feature].dependencies[template] ?? []) {
      dropped.push(dependency)
      for (const section of ['dependencies', 'devDependencies']) {
        pkg = setJsonc(pkg, [section, dependency], undefined)
      }
    }
  }

  await writeFile(manifest, pkg)

  for (const source of sources) {
    if (!existsSync(source)) {
      continue
    }

    const text = await readFile(source, 'utf8')
    const code = /\.(tsx?|astro|js)$/.test(source)
    const opened = code
      ? DORMANT.filter((feature) => enabled[feature]).reduce(openDormant, text)
      : text
    const cut = cutFeatures(opened, enabled, source)

    if (dropped.some((dependency) => cut.includes(`'${dependency}`))) {
      throw new Error(`${source} still imports a package that was removed, outside its marker`)
    }

    if (cut !== text) {
      await writeFile(source, cut)
    }
  }
}

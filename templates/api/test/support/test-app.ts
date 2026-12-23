import { FakeMailer } from '@test/support/fakes/fake-mailer' // lore:mail
import { FakeTextMessages } from '@test/support/fakes/fake-text-messages' // lore:sms
import { testEnv, testOrm } from '@test/support/setup'
import { RequestContext } from '@mikro-orm/postgresql' // lore:staff
import type { LightMyRequestResponse } from 'fastify' // lore:sign-in
import type { DependencyContainer } from 'tsyringe'
import type { Role } from '@/domain/auth/entities/user.entity' // lore:staff
import { MAILER } from '@/domain/auth/ports/mailer.port' // lore:mail
import { TEXT_MESSAGES } from '@/domain/auth/ports/text-messages.port' // lore:sms
import { CreateUserUseCase } from '@/domain/auth/use-cases/create-user.use-case' // lore:staff
import type { Env } from '@/infra/config/env'
import { createContainer } from '@/infra/di'
import { buildApp } from '@/infra/http/app'

export const ORIGIN = 'http://localhost:5173' // lore:sign-in
export const PASSWORD = 'correct-horse-battery' // lore:password

// lore:sign-in
type SignInOptions = {
  bearer?: boolean
  email?: string
  roles?: Role[] // lore:staff
}

// The response that delivered the session, and the email or phone it was opened for.
type SignedIn = { response: LightMyRequestResponse; address: string }

async function noWayIn(): Promise<SignedIn> {
  throw new Error('This project has no way to sign in')
}
// lore:end-sign-in

// The application as a test meets it: the real container over the test database.
// lore:mail
// Its mailer is one whose inbox the test can read.
// lore:end-mail
export async function testApp({
  env = testEnv(),
  configure,
}: {
  env?: Env
  configure?: (container: DependencyContainer) => void
} = {}) {
  const container = createContainer({ env, orm: testOrm() })
  // lore:mail
  const mailer = new FakeMailer()

  container.register(MAILER, { useValue: mailer })
  // lore:end-mail
  // lore:sms
  const texts = new FakeTextMessages()

  container.register(TEXT_MESSAGES, { useValue: texts })
  // lore:end-sms
  configure?.(container)

  const app = await buildApp(container)
  // lore:sign-in
  const headersFor = (bearer: boolean) =>
    bearer ? { 'x-auth-transport': 'bearer' } : { origin: ORIGIN }

  // lore:email-code
  // Asks for a code and enters it; the first code an address enters creates its account.
  async function signInByCode({
    bearer = false,
    email = `ana.${crypto.randomUUID()}@example.com`,
  }: SignInOptions = {}): Promise<SignedIn> {
    const headers = headersFor(bearer)

    await app.inject({ method: 'POST', url: '/api/auth/email/code', headers, payload: { email } })

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/email/sign-in',
      headers,
      payload: { email, code: mailer.lastCode(email) },
    })

    return { response, address: email }
  }
  // lore:end-email-code

  // lore:phone-code
  // Asks for a code by text and enters it; a number nobody signed in with gets its own account. Each test's number
  // is new, in a range the API texts.
  async function signInByPhone({ bearer = false }: SignInOptions = {}): Promise<SignedIn> {
    const headers = headersFor(bearer)
    const phone = `+1415555${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}`

    await app.inject({ method: 'POST', url: '/api/auth/phone/code', headers, payload: { phone } })

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/phone/sign-in',
      headers,
      payload: { phone, code: texts.lastCode(phone) },
    })

    return { response, address: phone }
  }
  // lore:end-phone-code

  // lore:password
  // An account whose password is PASSWORD, opened the project's way through the real routes, and a session for it.
  // lore:sign-up
  // Signs up and, where the email must be confirmed first, confirms it.
  // lore:end-sign-up
  // lore:staff
  // The staff open it with these roles; it signs in with the temporary password and replaces it with PASSWORD.
  // lore:end-staff
  async function signInWithPassword({
    bearer = false,
    email = `ana.${crypto.randomUUID()}@example.com`,
    roles = [], // lore:staff
  }: SignInOptions = {}): Promise<SignedIn> {
    const headers = headersFor(bearer)
    // lore:sign-up
    let response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-up',
      headers,
      payload: { name: 'Ana', email, password: PASSWORD },
    })

    // lore:email
    if (response.body.includes('verificationRequired')) {
      response = await app.inject({
        method: 'POST',
        url: '/api/auth/email/verify',
        headers,
        payload: { email, code: mailer.lastCode(email) },
      })
    }

    // lore:end-email
    // lore:end-sign-up
    // lore:staff
    const { temporaryPassword } = await RequestContext.create(testOrm().em, () =>
      container.resolve(CreateUserUseCase).execute({ name: 'Ana', email, roles }),
    )
    const first = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in',
      headers,
      payload: { email, password: temporaryPassword },
    })
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/password',
      headers: {
        ...headers,
        ...(bearer
          ? { authorization: `Bearer ${first.json().accessToken}` }
          : { cookie: cookieHeader(first) }),
      },
      payload: { currentPassword: temporaryPassword, password: PASSWORD },
    })

    // lore:end-staff
    return { response, address: email }
  }
  // lore:end-password

  // A session through the project's own way in, the first it has: the response that delivered it carries cookies
  // for the web and the tokens in its body for a bearer client.
  const [signIn = noWayIn] = [
    signInByCode, // lore:email-code
    signInByPhone, // lore:phone-code
    signInWithPassword, // lore:password
  ]
  // lore:end-sign-in

  return {
    app,
    signIn, // lore:sign-in
    signInWithPassword, // lore:password
    mailer, // lore:mail
    texts, // lore:sms
  }
}

// lore:sign-in
export function cookieHeader(response: { cookies: { name: string; value: string }[] }): string {
  return response.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; ')
}
// lore:end-sign-in

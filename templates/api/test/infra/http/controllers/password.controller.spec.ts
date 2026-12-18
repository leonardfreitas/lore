import { PASSWORD, testApp } from '@test/support/test-app'
import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BASE_LOCALE } from '@/i18n/locales'
import { messagesFor } from '@/i18n/messages'

const BEARER = { 'x-auth-transport': 'bearer' }

let app: FastifyInstance
let signIn: Awaited<ReturnType<typeof testApp>>['signInWithPassword']

beforeEach(async () => {
  ;({ app, signInWithPassword: signIn } = await testApp())
})

afterEach(async () => {
  await app.close()
})

describe('changing the password', () => {
  it('ends the other sessions, keeps the one that asked, and signs in with the new password', async () => {
    const { response, address: email } = await signIn({ bearer: true })
    const first = response.json()
    const other = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in',
      headers: BEARER,
      payload: { email, password: PASSWORD },
    })

    const changed = await app.inject({
      method: 'POST',
      url: '/api/auth/password',
      headers: { ...BEARER, authorization: `Bearer ${first.accessToken}` },
      payload: { currentPassword: PASSWORD, password: 'a-whole-new-passphrase' },
    })
    const session = (token: string) =>
      app.inject({ url: '/api/auth/session', headers: { authorization: `Bearer ${token}` } })

    expect(changed.statusCode).toBe(200)
    expect((await session(changed.json().accessToken)).statusCode).toBe(200)
    expect((await session(other.json().accessToken)).statusCode).toBe(401)
    expect((await session(first.accessToken)).statusCode).toBe(401)

    const withNew = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in',
      headers: BEARER,
      payload: { email, password: 'a-whole-new-passphrase' },
    })
    expect(withNew.statusCode).toBe(200)
  })

  it('answers a wrong current password and an unchanged one with 422 and their codes', async () => {
    const { response } = await signIn({ bearer: true })
    const headers = { ...BEARER, authorization: `Bearer ${response.json().accessToken}` }
    const change = (payload: Record<string, string>) =>
      app.inject({ method: 'POST', url: '/api/auth/password', headers, payload })

    const wrong = await change({ currentPassword: 'not-mine', password: 'a-whole-new-passphrase' })
    const same = await change({ currentPassword: PASSWORD, password: PASSWORD })

    expect(wrong.statusCode).toBe(422)
    expect(wrong.json()).toMatchObject({
      code: 'invalid_current_password',
      detail: messagesFor(BASE_LOCALE).errors.invalidCurrentPassword,
    })
    expect(same.statusCode).toBe(422)
    expect(same.json().code).toBe('password_unchanged')
  })
})

describe('password routes, refusing', () => {
  it('answers a wrong password with 401, as problem+json', async () => {
    const { address: email } = await signIn({ bearer: true })

    const wrong = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in',
      headers: BEARER,
      payload: { email, password: 'wrong-password' },
    })

    expect(wrong.statusCode).toBe(401)
    expect(wrong.headers['content-type']).toContain('application/problem+json')
    expect(wrong.json()).toMatchObject({
      detail: messagesFor(BASE_LOCALE).errors.invalidCredentials,
    })
  })

  // lore:sign-up
  it('answers a taken email at sign-up with 409', async () => {
    const { address: email } = await signIn({ bearer: true })

    const taken = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-up',
      headers: BEARER,
      payload: { name: 'Ana', email, password: PASSWORD },
    })

    expect(taken.statusCode).toBe(409)
    expect(taken.headers['content-type']).toContain('application/problem+json')
  })

  it('names the fields a sign-up gets wrong', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-up',
      headers: BEARER,
      payload: { name: '', email: 'not-an-email', password: 'short' },
    })

    expect(response.statusCode).toBe(400)
    expect(Object.keys(response.json().errors).sort()).toEqual(['email', 'name', 'password'])
  })
  // lore:end-sign-up

  it('slows down repeated sign-in attempts from one address', async () => {
    const attempt = () =>
      app.inject({
        method: 'POST',
        url: '/api/auth/sign-in',
        headers: BEARER,
        payload: { email: 'nobody@example.com', password: 'whatever' },
      })

    for (let i = 0; i < 10; i += 1) {
      expect((await attempt()).statusCode).toBe(401)
    }

    const limited = await attempt()

    expect(limited.statusCode).toBe(429)
    expect(limited.headers['content-type']).toContain('application/problem+json')
  })
})

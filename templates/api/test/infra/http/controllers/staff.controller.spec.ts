import { PASSWORD, testApp } from '@test/support/test-app'
import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Role } from '@/domain/auth/entities/user.entity'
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

// The headers of an account with these roles, signed in with a password of its own.
async function signedIn(roles: Role[]) {
  const { response, address } = await signIn({ bearer: true, roles })

  return { headers: { ...BEARER, authorization: `Bearer ${response.json().accessToken}` }, address }
}

function bearer(accessToken: string) {
  return { ...BEARER, authorization: `Bearer ${accessToken}` }
}

async function signInAs(email: string, password: string) {
  return app.inject({
    method: 'POST',
    url: '/api/auth/sign-in',
    headers: BEARER,
    payload: { email, password },
  })
}

describe('managing the accounts', () => {
  it('opens an account whose temporary password only lets it replace the password, read its session and sign out', async () => {
    const { headers } = await signedIn(['admin'])

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/users',
      headers,
      payload: { name: 'Bia', email: 'bia@example.com', roles: ['member'] },
    })
    const { temporaryPassword } = created.json()

    expect(created.statusCode).toBe(201)
    expect(created.json().user).toMatchObject({ email: 'bia@example.com', mustChangePassword: true })

    const first = await signInAs('bia@example.com', temporaryPassword)
    const own = bearer(first.json().accessToken)
    const profile = await app.inject({ url: '/api/v1/users/me', headers: own })
    const session = await app.inject({ url: '/api/auth/session', headers: own })

    expect(profile.statusCode).toBe(403)
    expect(profile.json()).toMatchObject({
      code: 'password_change_required',
      detail: messagesFor(BASE_LOCALE).errors.passwordChangeRequired,
    })
    expect(session.statusCode).toBe(200)
    expect(session.json().user).toMatchObject({ mustChangePassword: true, permissions: [] })

    const changed = await app.inject({
      method: 'POST',
      url: '/api/auth/password',
      headers: own,
      payload: { currentPassword: temporaryPassword, password: PASSWORD },
    })
    const after = await app.inject({
      url: '/api/v1/users/me',
      headers: bearer(changed.json().accessToken),
    })

    expect(changed.statusCode).toBe(200)
    expect(after.statusCode).toBe(200)
  })

  it('lists the accounts, newest first, a page at a time', async () => {
    const { headers } = await signedIn(['admin'])
    await signedIn([])

    const page = await app.inject({ url: '/api/v1/users?limit=1', headers })
    const next = await app.inject({
      url: `/api/v1/users?limit=1&after=${page.json().nextCursor}`,
      headers,
    })

    expect(page.statusCode).toBe(200)
    expect(page.json().data[0].roles).toEqual([])
    expect(next.json()).toMatchObject({ data: [{ roles: ['admin'] }], nextCursor: null })
  })

  it('disables an account: its session stops at the next request, and its password signs in no more', async () => {
    const { headers } = await signedIn(['admin'])
    const bia = await signedIn([])
    const [user] = (await app.inject({ url: '/api/v1/users?limit=1', headers })).json().data

    const disabled = await app.inject({
      method: 'PATCH',
      url: `/api/v1/users/${user.id}`,
      headers,
      payload: { disabled: true },
    })
    const refused = await signInAs(bia.address, PASSWORD)

    expect(disabled.statusCode).toBe(200)
    expect((await app.inject({ url: '/api/v1/users/me', headers: bia.headers })).statusCode).toBe(401)
    expect(refused.statusCode).toBe(401)
    expect(refused.json().detail).toBe(messagesFor(BASE_LOCALE).errors.invalidCredentials)
  })

  it('gives a new temporary password and ends the sessions the account had', async () => {
    const { headers } = await signedIn(['admin'])
    const bia = await signedIn([])
    const [user] = (await app.inject({ url: '/api/v1/users?limit=1', headers })).json().data

    const reset = await app.inject({
      method: 'POST',
      url: `/api/v1/users/${user.id}/password`,
      headers,
    })

    expect(reset.statusCode).toBe(200)
    expect((await app.inject({ url: '/api/v1/users/me', headers: bia.headers })).statusCode).toBe(401)
    expect((await signInAs(bia.address, reset.json().temporaryPassword)).statusCode).toBe(200)
  })
})

describe('managing the accounts, refusing', () => {
  it('answers whoever lacks users:manage with 403', async () => {
    const { headers } = await signedIn([])

    const response = await app.inject({ url: '/api/v1/users', headers })

    expect(response.statusCode).toBe(403)
    expect(response.headers['content-type']).toContain('application/problem+json')
  })

  it('refuses to let an admin disable themselves, with 422 and its code', async () => {
    const { headers } = await signedIn(['admin'])
    const [me] = (await app.inject({ url: '/api/v1/users', headers })).json().data

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/v1/users/${me.id}`,
      headers,
      payload: { disabled: true },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json().code).toBe('own_access')
  })

  it('answers a taken email with 409, a role that does not exist with 400, and an unknown id with 404', async () => {
    const { headers, address } = await signedIn(['admin'])
    const create = (payload: Record<string, unknown>) =>
      app.inject({ method: 'POST', url: '/api/v1/users', headers, payload })

    const taken = await create({ name: 'Ana', email: address, roles: [] })
    const role = await create({ name: 'Bia', email: 'bia@example.com', roles: ['owner'] })
    const unknown = await app.inject({
      method: 'PATCH',
      url: `/api/v1/users/${crypto.randomUUID()}`,
      headers,
      payload: { disabled: true },
    })

    expect(taken.statusCode).toBe(409)
    expect(role.statusCode).toBe(400)
    expect(unknown.statusCode).toBe(404)
  })
})

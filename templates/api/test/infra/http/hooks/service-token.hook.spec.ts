import { testEnv } from '@test/support/setup'
import { testApp } from '@test/support/test-app'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

const TOKEN = 'a-service-token-of-at-least-32-characters'

let app: FastifyInstance | undefined

afterEach(async () => {
  await app?.close()
})

// The API as the first API meets it, with a route of the test's own, as the project's routes will be.
async function call(serviceToken: string | undefined, url: string, authorization?: string) {
  ;({ app } = await testApp({ env: { ...testEnv(), SERVICE_TOKEN: serviceToken } }))
  app.get('/api/invoices', async () => ({ invoices: [] }))

  return app.inject({ url, headers: authorization === undefined ? {} : { authorization } })
}

describe("a basic API's token", () => {
  it('lets the first API in with it', async () => {
    const response = await call(TOKEN, '/api/invoices', `Bearer ${TOKEN}`)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ invoices: [] })
  })

  it('answers 404 without it, with another one, and when the API has none', async () => {
    expect((await call(TOKEN, '/api/invoices')).statusCode).toBe(404)
    await app?.close()
    expect(
      (await call(TOKEN, '/api/invoices', 'Bearer another-token-of-at-least-32-characters'))
        .statusCode,
    ).toBe(404)
    await app?.close()
    expect((await call(undefined, '/api/invoices', `Bearer ${TOKEN}`)).statusCode).toBe(404)
  })

  it('leaves health open, which the platform probes', async () => {
    expect((await call(TOKEN, '/api/health/live')).statusCode).toBe(200)
  })
})

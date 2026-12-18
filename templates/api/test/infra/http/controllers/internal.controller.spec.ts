import { testEnv } from '@test/support/setup'
import { testApp } from '@test/support/test-app'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

const TOKEN = 'a-worker-token-of-at-least-32-characters'

let app: FastifyInstance | undefined

afterEach(async () => {
  await app?.close()
})

async function prune(workerToken: string | undefined, authorization?: string) {
  ;({ app } = await testApp({ env: { ...testEnv(), WORKER_TOKEN: workerToken } }))

  return app.inject({
    method: 'POST',
    url: '/api/internal/sessions/prune',
    headers: authorization === undefined ? {} : { authorization },
  })
}

describe('the internal routes', () => {
  it("answer the worker's token", async () => {
    const response = await prune(TOKEN, `Bearer ${TOKEN}`)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ deleted: expect.any(Number) })
  })

  it('answer 404 without the token, with another one, and when the API has none', async () => {
    expect((await prune(TOKEN)).statusCode).toBe(404)
    await app?.close()
    expect((await prune(TOKEN, 'Bearer another-token-of-at-least-32-characters')).statusCode).toBe(404)
    await app?.close()
    expect((await prune(undefined, `Bearer ${TOKEN}`)).statusCode).toBe(404)
  })
})

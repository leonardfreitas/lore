import type { Context, ScheduledEvent } from 'aws-lambda'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadConfig } from '@/config'
import { handler } from '@/handlers/prune-sessions'

const TOKEN = 'a-worker-token-of-at-least-32-characters'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the prune-sessions job', () => {
  it("calls the API's internal route with the worker's token, and logs what it deleted", async () => {
    vi.stubEnv('API_URL', 'http://api.test/')
    vi.stubEnv('WORKER_TOKEN', TOKEN)
    const fetch = vi.fn(async () => Response.json({ deleted: 3 }))
    vi.stubGlobal('fetch', fetch)
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await handler({} as ScheduledEvent, {} as Context, () => undefined)

    expect(fetch).toHaveBeenCalledWith('http://api.test/api/internal/sessions/prune', {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(log).toHaveBeenCalledWith(JSON.stringify({ message: 'sessions pruned', deleted: 3 }))
  })

  it('fails when the API refuses, so Lambda records the run as failed', async () => {
    vi.stubEnv('API_URL', 'http://api.test')
    vi.stubEnv('WORKER_TOKEN', TOKEN)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    )

    await expect(handler({} as ScheduledEvent, {} as Context, () => undefined)).rejects.toThrow(
      'POST /api/internal/sessions/prune answered 404',
    )
  })
})

describe('the configuration', () => {
  it('names what is missing, and refuses a token shorter than the API accepts', () => {
    expect(() => loadConfig({})).toThrow('Invalid environment: API_URL, WORKER_TOKEN')
    expect(() => loadConfig({ API_URL: 'http://api.test', WORKER_TOKEN: 'short' })).toThrow(
      'Invalid environment: WORKER_TOKEN',
    )
  })
})

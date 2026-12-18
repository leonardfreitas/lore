import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Config, loadConfig } from '@/config'
import { pruneSessions } from '@/jobs/prune-sessions'
import { startSchedule } from '@/schedule'

const TOKEN = 'a-worker-token-of-at-least-32-characters'
const config: Config = { apiUrl: 'http://api.test', workerToken: TOKEN }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the prune-sessions job', () => {
  it("calls the API's internal route with the worker's token, and logs what it deleted", async () => {
    const fetch = vi.fn(async () => Response.json({ deleted: 3 }))
    vi.stubGlobal('fetch', fetch)
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await pruneSessions(config)

    expect(fetch).toHaveBeenCalledWith('http://api.test/api/internal/sessions/prune', {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(log).toHaveBeenCalledWith(
      JSON.stringify({ job: 'prune-sessions', message: 'sessions pruned', deleted: 3 }),
    )
  })

  it('fails when the API refuses, which the schedule logs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    )

    await expect(pruneSessions(config)).rejects.toThrow(
      'POST /api/internal/sessions/prune answered 404',
    )
  })
})

describe('the schedule', () => {
  it('runs a job only once its variable switches it on, daily in UTC, never over itself', () => {
    expect(startSchedule(config, {})).toEqual([])
    expect(startSchedule(config, { PRUNE_SCHEDULE_STATE: 'DISABLED' })).toEqual([])

    const [job, ...others] = startSchedule(config, { PRUNE_SCHEDULE_STATE: 'ENABLED' })

    try {
      expect(others).toEqual([])
      expect(job?.name).toBe('prune-sessions')
      expect(job?.getPattern()).toBe('0 3 * * *')
      expect(job?.options.protect).toBe(true)
      expect(job?.nextRun()?.getUTCHours()).toBe(3)
    } finally {
      job?.stop()
    }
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

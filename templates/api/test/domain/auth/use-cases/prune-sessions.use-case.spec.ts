import { InMemorySessionRepository } from '@test/support/fakes/in-memory-session.repository'
import { describe, expect, it } from 'vitest'
import { Session } from '@/domain/auth/entities/session.entity'
import { PRUNE_AFTER_MS, PruneSessionsUseCase } from '@/domain/auth/use-cases/prune-sessions.use-case'

const DAY = 24 * 60 * 60 * 1000

describe('PruneSessionsUseCase', () => {
  it('deletes what ended more than thirty days ago, and says how many', async () => {
    const sessions = new InMemorySessionRepository()
    const now = new Date()
    const ago = (ms: number) => new Date(now.getTime() - ms)
    const live = new Session('user-1', 'live', now, 30 * DAY)
    const old = new Session('user-1', 'old', ago(PRUNE_AFTER_MS + 2 * DAY), DAY)
    const recent = new Session('user-1', 'recent', ago(2 * DAY), DAY)

    for (const session of [live, old, recent]) await sessions.save(session)

    await expect(new PruneSessionsUseCase(sessions).execute(now)).resolves.toEqual({ deleted: 1 })
    expect([...sessions.rows.values()].map((session) => session.tokenHash).sort()).toEqual([
      'live',
      'recent',
    ])
  })
})

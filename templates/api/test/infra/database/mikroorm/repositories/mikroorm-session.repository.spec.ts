import { testOrm } from '@test/support/setup'
import { describe, expect, it } from 'vitest'
import { Session } from '@/domain/auth/entities/session.entity'
import { User } from '@/domain/auth/entities/user.entity'
import { MikroOrmSessionRepository } from '@/infra/database/mikroorm/repositories/mikroorm-session.repository'
import { MikroOrmUserRepository } from '@/infra/database/mikroorm/repositories/mikroorm-user.repository'

const DAY = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY)

describe('MikroOrmSessionRepository', () => {
  it('deletes the sessions that expired or were revoked before the cutoff, and keeps the rest', async () => {
    const user = new User({ email: `ana.${crypto.randomUUID()}@example.com` })
    await new MikroOrmUserRepository(testOrm().em.fork()).save(user)
    const sessions = new MikroOrmSessionRepository(testOrm().em.fork())

    const live = new Session(user.id, 'live', new Date(), 30 * DAY)
    const expired = new Session(user.id, 'expired', daysAgo(100), DAY)
    const revokedLongAgo = new Session(user.id, 'revoked-long-ago', daysAgo(90), 365 * DAY)
    const revokedLately = new Session(user.id, 'revoked-lately', daysAgo(5), 365 * DAY)
    revokedLongAgo.revoke(daysAgo(60))
    revokedLately.revoke(daysAgo(2))

    for (const session of [live, expired, revokedLongAgo, revokedLately]) {
      await sessions.save(session)
    }

    await new MikroOrmSessionRepository(testOrm().em.fork()).deleteEndedBefore(daysAgo(30))

    const after = new MikroOrmSessionRepository(testOrm().em.fork())
    expect(await after.findById(live.id)).not.toBeNull()
    expect(await after.findById(revokedLately.id)).not.toBeNull()
    expect(await after.findById(expired.id)).toBeNull()
    expect(await after.findById(revokedLongAgo.id)).toBeNull()
  })
})

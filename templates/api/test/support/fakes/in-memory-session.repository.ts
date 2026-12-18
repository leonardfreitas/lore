import type { Session } from '@/domain/auth/entities/session.entity'
import type { SessionRepository } from '@/domain/auth/repositories/session.repository'

export class InMemorySessionRepository implements SessionRepository {
  readonly rows = new Map<string, Session>()

  async findById(id: string): Promise<Session | null> {
    return this.rows.get(id) ?? null
  }

  lockById(id: string): Promise<Session | null> {
    return this.findById(id)
  }

  async save(session: Session): Promise<void> {
    session.id ??= crypto.randomUUID()
    this.rows.set(session.id, session)
  }

  async revokeAllFor(userId: string, now: Date): Promise<void> {
    for (const session of this.rows.values()) {
      if (session.userId === userId) {
        session.revoke(now)
      }
    }
  }

  async deleteEndedBefore(cutoff: Date): Promise<number> {
    const ended = [...this.rows.values()].filter(
      (session) =>
        session.expiresAt < cutoff || (session.revokedAt !== null && session.revokedAt < cutoff),
    )

    for (const session of ended) {
      this.rows.delete(session.id)
    }

    return ended.length
  }
}

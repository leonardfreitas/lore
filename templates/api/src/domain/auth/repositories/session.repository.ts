import type { Session } from '@/domain/auth/entities/session.entity'

export interface SessionRepository {
  findById(id: string): Promise<Session | null>
  // Reads the row and holds it until the surrounding transaction ends, so two rotations cannot interleave.
  lockById(id: string): Promise<Session | null>
  save(session: Session): Promise<void>
  // Every session of the user, at once: when the way into the account changes, whatever was open ends.
  revokeAllFor(userId: string, now: Date): Promise<void>
  // Deletes every session that expired or was revoked before `cutoff`; how many it deleted.
  deleteEndedBefore(cutoff: Date): Promise<number>
}

export const SESSION_REPOSITORY = Symbol('SessionRepository')

import { inject, injectable } from 'tsyringe'
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '@/domain/auth/repositories/session.repository'

// How long a session that ended stays before it is deleted: long enough to look into a sign-in that went wrong.
export const PRUNE_AFTER_MS = 30 * 24 * 60 * 60 * 1000

// A session that ended, by expiring or being revoked, is never valid again; kept for ever, the table only grows.
// A worker calls this once a day, through the internal routes (.lore/features/workers/worker/worker.md).
@injectable()
export class PruneSessionsUseCase {
  constructor(@inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository) {}

  async execute(now = new Date()): Promise<{ deleted: number }> {
    const deleted = await this.sessions.deleteEndedBefore(new Date(now.getTime() - PRUNE_AFTER_MS))

    return { deleted }
  }
}

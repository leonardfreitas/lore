import { inject, injectable } from 'tsyringe'
import type { Permission } from '@/domain/auth/entities/user.entity' // lore:staff
import type { AccessClaims } from '@/domain/auth/ports/access-tokens.port'
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '@/domain/auth/repositories/session.repository'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository' // lore:staff

// Who a request comes from, once the session behind its token holds.
export type Access = {
  userId: string
  sessionId: string
  // lore:staff
  // What the account's roles grant, and whether it must replace a temporary password before anything else.
  permissions: Permission[]
  mustChangePassword: boolean
  // lore:end-staff
}

// An access token proves who signed in; the session it names says whether that still holds. Read on every request,
// so signing out, a reset password, a deleted account or an ended membership stops the very next one, not when the
// token expires. The session belongs to its user and goes with them, so it answers for the account too.
@injectable()
export class CheckAccessUseCase {
  constructor(
    @inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @inject(USER_REPOSITORY) private readonly users: UserRepository, // lore:staff
  ) {}

  async execute(claims: AccessClaims): Promise<Access | null> {
    const session = await this.sessions.findById(claims.sessionId)

    if (session === null || session.userId !== claims.userId || !session.isActive(new Date())) {
      return null
    }

    // lore:staff
    const user = await this.users.findById(session.userId)

    // Disabling an account ends its sessions; this stops one opened since, as by a password reset by email.
    if (user === null || user.disabledAt !== null) {
      return null
    }

    // lore:end-staff
    return {
      userId: session.userId,
      sessionId: session.id,
      permissions: user.permissions(), // lore:staff
      mustChangePassword: user.mustChangePassword, // lore:staff
    }
  }
}

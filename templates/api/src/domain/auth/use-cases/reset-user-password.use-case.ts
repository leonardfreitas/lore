import { inject, injectable } from 'tsyringe'
import type { TemporaryPasswordResponseDto } from '@/domain/auth/dto/user-response.dto'
import { NotPermittedError } from '@/domain/auth/errors/not-permitted.error'
import { UserNotFoundError } from '@/domain/auth/errors/user-not-found.error'
import { PASSWORD_HASHER, type PasswordHasher } from '@/domain/auth/ports/password-hasher.port'
import {
  TEMPORARY_PASSWORDS,
  type TemporaryPasswords,
} from '@/domain/auth/ports/temporary-passwords.port'
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '@/domain/auth/repositories/session.repository'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository'
import {
  TRANSACTION_MANAGER,
  type TransactionManager,
} from '@/domain/shared/transactions/transaction-manager'

// Someone lost their password: the staff give them a temporary one, shown once, and every session they had ends,
// since whoever knew the old one may hold it.
@injectable()
export class ResetUserPasswordUseCase {
  constructor(
    @inject(USER_REPOSITORY) private readonly users: UserRepository,
    @inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @inject(TEMPORARY_PASSWORDS) private readonly temporaryPasswords: TemporaryPasswords,
    @inject(TRANSACTION_MANAGER) private readonly transactions: TransactionManager,
  ) {}

  async execute(actorId: string, userId: string): Promise<TemporaryPasswordResponseDto> {
    const [actor, user] = await Promise.all([
      this.users.findById(actorId),
      this.users.findById(userId),
    ])

    if (user === null) {
      throw new UserNotFoundError()
    }

    // A temporary password signs in as the account: nobody takes one for an account that holds more than they do.
    if (actor === null || !actor.holdsAll(user.roles)) {
      throw new NotPermittedError()
    }

    const temporaryPassword = this.temporaryPasswords.create()
    const passwordHash = await this.hasher.hash(temporaryPassword)

    await this.transactions.run(async () => {
      user.setTemporaryPassword(passwordHash)
      await this.users.save(user)
      await this.sessions.revokeAllFor(user.id, new Date())
    })

    return { temporaryPassword }
  }
}

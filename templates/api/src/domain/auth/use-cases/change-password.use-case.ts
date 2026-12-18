import { inject, injectable } from 'tsyringe'
import type { ChangePasswordDto } from '@/domain/auth/dto/change-password.dto'
import { InvalidCurrentPasswordError } from '@/domain/auth/errors/invalid-current-password.error'
import { PasswordUnchangedError } from '@/domain/auth/errors/password-unchanged.error'
import { PASSWORD_HASHER, type PasswordHasher } from '@/domain/auth/ports/password-hasher.port'
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '@/domain/auth/repositories/session.repository'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository'
import {
  type SessionTokens,
  StartSessionUseCase,
} from '@/domain/auth/use-cases/start-session.use-case'
import {
  TRANSACTION_MANAGER,
  type TransactionManager,
} from '@/domain/shared/transactions/transaction-manager'

@injectable()
export class ChangePasswordUseCase {
  constructor(
    @inject(USER_REPOSITORY) private readonly users: UserRepository,
    @inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @inject(TRANSACTION_MANAGER) private readonly transactions: TransactionManager,
    private readonly startSession: StartSessionUseCase,
  ) {}

  // The current password proves the person at the screen is the owner. Every session ends, since whoever knew the old
  // password may hold one, and the one asking goes on in a new session of its own.
  async execute(userId: string, { currentPassword, password }: ChangePasswordDto): Promise<SessionTokens> {
    const user = await this.users.findById(userId)
    const hash = user?.passwordHash ?? undefined

    // An account without a password, made by a code or a provider, has none to change: the same answer as a wrong one.
    if (user === null || !(await this.hasher.verify(hash, currentPassword))) {
      throw new InvalidCurrentPasswordError()
    }

    if (await this.hasher.verify(hash, password)) {
      throw new PasswordUnchangedError()
    }

    const passwordHash = await this.hasher.hash(password)

    await this.transactions.run(async () => {
      user.changePassword(passwordHash)
      await this.users.save(user)
      await this.sessions.revokeAllFor(user.id, new Date())
    })

    return this.startSession.execute(user.id)
  }
}

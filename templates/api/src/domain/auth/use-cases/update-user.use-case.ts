import { inject, injectable } from 'tsyringe'
import type { UpdateUserDto } from '@/domain/auth/dto/update-user.dto'
import type { UserResponseDto } from '@/domain/auth/dto/user-response.dto'
import { User } from '@/domain/auth/entities/user.entity'
import { NotPermittedError } from '@/domain/auth/errors/not-permitted.error'
import { OwnAccessError } from '@/domain/auth/errors/own-access.error'
import { UserNotFoundError } from '@/domain/auth/errors/user-not-found.error'
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '@/domain/auth/repositories/session.repository'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository'
import { summarize } from '@/domain/auth/services/user-summary.service'
import {
  TRANSACTION_MANAGER,
  type TransactionManager,
} from '@/domain/shared/transactions/transaction-manager'
import { FindProfileUseCase } from '@/domain/users/use-cases/find-profile.use-case'

// The staff change what an account may do, or disable it in place of deleting it: its history stays, and its
// sessions end, so its next request is refused.
@injectable()
export class UpdateUserUseCase {
  constructor(
    @inject(USER_REPOSITORY) private readonly users: UserRepository,
    @inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @inject(TRANSACTION_MANAGER) private readonly transactions: TransactionManager,
    private readonly findProfile: FindProfileUseCase,
  ) {}

  async execute(
    actorId: string,
    userId: string,
    { roles, disabled }: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const now = new Date()

    const user = await this.transactions.run(async () => {
      // Both accounts locked, always in the same order, so two members of the staff changing each other at once go
      // one after the other, and the second reads what the first left.
      const locked = new Map<string, User | null>()

      for (const id of [...new Set([actorId, userId])].sort()) {
        locked.set(id, await this.users.lockById(id))
      }

      const actor = locked.get(actorId) ?? null
      const user = locked.get(userId) ?? null

      if (user === null) {
        throw new UserNotFoundError()
      }

      // Read under the lock: a right taken away a moment ago is gone. Nobody changes an account, or gives a role,
      // that holds more than they do.
      if (
        actor === null ||
        actor.disabledAt !== null ||
        !actor.can('users:manage') ||
        !actor.holdsAll(user.roles) ||
        (roles !== undefined && !actor.holdsAll(roles))
      ) {
        throw new NotPermittedError()
      }

      // Refused before anything changes: another member of the staff may do it, so someone always manages the rest.
      if (
        user.id === actor.id &&
        (disabled === true || (roles !== undefined && !User.grants(roles, 'users:manage')))
      ) {
        throw new OwnAccessError()
      }

      if (roles !== undefined) {
        user.changeRoles(roles)
      }

      // Either way its sessions end: disabled, it has none; enabled again, none opened while it was off comes back.
      if (disabled === true) {
        user.disable(now)
        await this.sessions.revokeAllFor(user.id, now)
      } else if (disabled === false) {
        user.enable()
        await this.sessions.revokeAllFor(user.id, now)
      }

      await this.users.save(user)

      return user
    })

    return summarize(user, (await this.findProfile.execute(user.id)).displayName)
  }
}

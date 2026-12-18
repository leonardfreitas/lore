import { inject, injectable } from 'tsyringe'
import type { CreateUserDto } from '@/domain/auth/dto/create-user.dto'
import type { CreatedUserResponseDto } from '@/domain/auth/dto/user-response.dto'
import { User } from '@/domain/auth/entities/user.entity'
import { EmailTakenError } from '@/domain/auth/errors/email-taken.error'
import { NotPermittedError } from '@/domain/auth/errors/not-permitted.error'
import { PASSWORD_HASHER, type PasswordHasher } from '@/domain/auth/ports/password-hasher.port'
import {
  TEMPORARY_PASSWORDS,
  type TemporaryPasswords,
} from '@/domain/auth/ports/temporary-passwords.port'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository'
import { summarize } from '@/domain/auth/services/user-summary.service'
import {
  TRANSACTION_MANAGER,
  type TransactionManager,
} from '@/domain/shared/transactions/transaction-manager'
import { CreateProfileUseCase } from '@/domain/users/use-cases/create-profile.use-case'

// The staff open an account for someone, with the roles they choose and a temporary password shown once: the
// person signs in with it and replaces it before anything else.
@injectable()
export class CreateUserUseCase {
  constructor(
    @inject(USER_REPOSITORY) private readonly users: UserRepository,
    @inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @inject(TEMPORARY_PASSWORDS) private readonly temporaryPasswords: TemporaryPasswords,
    @inject(TRANSACTION_MANAGER) private readonly transactions: TransactionManager,
    private readonly createProfile: CreateProfileUseCase,
  ) {}

  // The member of the staff who asks gives only roles they hold; the command that makes the first admin has none.
  async execute(
    { name, email, roles }: CreateUserDto,
    actorId?: string,
  ): Promise<CreatedUserResponseDto> {
    if (actorId !== undefined) {
      const actor = await this.users.findById(actorId)

      if (actor === null || !actor.holdsAll(roles)) {
        throw new NotPermittedError()
      }
    }

    const address = User.normalizeEmail(email)
    const temporaryPassword = this.temporaryPasswords.create()
    const passwordHash = await this.hasher.hash(temporaryPassword)

    // The account and its profile exist together or not at all.
    const { user, profile } = await this.transactions.run(async () => {
      if ((await this.users.findByEmail(address)) !== null) {
        throw new EmailTakenError()
      }

      const user = new User({ email: address })

      user.changeRoles(roles)
      user.setTemporaryPassword(passwordHash)
      // The staff vouch for the address of someone they know, and hand the password over themselves.
      user.verifyEmail(new Date())

      await this.users.save(user)

      return { user, profile: await this.createProfile.execute(user.id, name) }
    })

    return { user: summarize(user, profile.displayName), temporaryPassword }
  }
}

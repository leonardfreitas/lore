import { EntityManager, UniqueConstraintViolationException } from '@mikro-orm/postgresql'
import { LockMode } from '@mikro-orm/postgresql' // lore:staff
import { injectable } from 'tsyringe'
import { User } from '@/domain/auth/entities/user.entity'
import { EmailTakenError } from '@/domain/auth/errors/email-taken.error'
import type { UserRepository } from '@/domain/auth/repositories/user.repository'

@injectable()
export class MikroOrmUserRepository implements UserRepository {
  constructor(private readonly em: EntityManager) {}

  findById(id: string): Promise<User | null> {
    return this.em.findOne(User, { id })
  }

  findByEmail(email: string): Promise<User | null> {
    return this.em.findOne(User, { email })
  }

  // lore:phone-code
  findByPhone(phone: string): Promise<User | null> {
    return this.em.findOne(User, { phone })
  }
  // lore:end-phone-code

  // lore:staff
  lockById(id: string): Promise<User | null> {
    return this.em.findOne(User, { id }, { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true })
  }

  list({ limit, after }: { limit: number; after?: string }): Promise<User[]> {
    return this.em.find(User, after === undefined ? {} : { id: { $lt: after } }, {
      orderBy: { id: 'desc' },
      limit,
    })
  }
  // lore:end-staff

  // lore:self-deletion
  async delete(userId: string): Promise<void> {
    await this.em.nativeDelete(User, { id: userId })
  }
  // lore:end-self-deletion

  async save(user: User): Promise<void> {
    try {
      await this.em.persist(user).flush()
    } catch (error) {
      // Two accounts opened at once with one address can both pass the check; the unique index settles which exists.
      if (error instanceof UniqueConstraintViolationException) {
        throw new EmailTakenError()
      }

      throw error
    }
  }
}

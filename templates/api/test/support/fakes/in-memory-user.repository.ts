import type { User } from '@/domain/auth/entities/user.entity'
import type { UserRepository } from '@/domain/auth/repositories/user.repository'

export class InMemoryUserRepository implements UserRepository {
  readonly rows = new Map<string, User>()

  async findById(id: string): Promise<User | null> {
    return this.rows.get(id) ?? null
  }

  async findByEmail(email: string): Promise<User | null> {
    return [...this.rows.values()].find((user) => user.email === email) ?? null
  }

  // lore:phone-code
  async findByPhone(phone: string): Promise<User | null> {
    return [...this.rows.values()].find((user) => user.phone === phone) ?? null
  }
  // lore:end-phone-code

  // lore:staff
  lockById(id: string): Promise<User | null> {
    return this.findById(id)
  }

  // The database orders by its UUID v7 ids, which follow creation; here the order of saving does.
  async list({ limit, after }: { limit: number; after?: string }): Promise<User[]> {
    const newestFirst = [...this.rows.values()].reverse()
    const start = after === undefined ? 0 : newestFirst.findIndex((user) => user.id === after) + 1

    return newestFirst.slice(start, start + limit)
  }
  // lore:end-staff

  // lore:self-deletion
  async delete(userId: string): Promise<void> {
    this.rows.delete(userId)
  }
  // lore:end-self-deletion

  async save(user: User): Promise<void> {
    // The database assigns the id; here the first save does.
    user.id ??= crypto.randomUUID()
    this.rows.set(user.id, user)
  }
}

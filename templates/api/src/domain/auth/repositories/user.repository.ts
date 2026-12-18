import type { User } from '@/domain/auth/entities/user.entity'

export interface UserRepository {
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  findByPhone(phone: string): Promise<User | null> // lore:phone-code
  // lore:staff
  // Read for a change, locked until the transaction ends.
  lockById(id: string): Promise<User | null>
  // Newest first, `limit` of them, older than the user `after` when it is given.
  list(page: { limit: number; after?: string }): Promise<User[]>
  // lore:end-staff
  save(user: User): Promise<void>
  // lore:self-deletion
  // Everything the database ties to the user goes with it, but what the application's own tables hold on purpose.
  delete(userId: string): Promise<void>
  // lore:end-self-deletion
}

export const USER_REPOSITORY = Symbol('UserRepository')

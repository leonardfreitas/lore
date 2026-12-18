import type { Profile } from '@/domain/users/entities/profile.entity'

export interface ProfileRepository {
  findByUserId(userId: string): Promise<Profile | null>
  findByUserIds(userIds: string[]): Promise<Profile[]> // lore:staff
  save(profile: Profile): Promise<void>
  deleteByUserId(userId: string): Promise<void> // lore:self-deletion
}

export const PROFILE_REPOSITORY = Symbol('ProfileRepository')

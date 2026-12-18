import { inject, injectable } from 'tsyringe'
import type { Profile } from '@/domain/users/entities/profile.entity'
import {
  PROFILE_REPOSITORY,
  type ProfileRepository,
} from '@/domain/users/repositories/profile.repository'

// The profiles of several users at once, by user: what a list of accounts shows beside each one.
@injectable()
export class FindProfilesUseCase {
  constructor(@inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository) {}

  async execute(userIds: string[]): Promise<Map<string, Profile>> {
    const found = userIds.length === 0 ? [] : await this.profiles.findByUserIds(userIds)

    return new Map(found.map((profile) => [profile.userId, profile]))
  }
}

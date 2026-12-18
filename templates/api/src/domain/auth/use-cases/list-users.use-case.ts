import { inject, injectable } from 'tsyringe'
import type { ListUsersDto } from '@/domain/auth/dto/list-users.dto'
import type { UserListResponseDto } from '@/domain/auth/dto/user-response.dto'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository'
import { summarize } from '@/domain/auth/services/user-summary.service'
import { FindProfilesUseCase } from '@/domain/users/use-cases/find-profiles.use-case'

@injectable()
export class ListUsersUseCase {
  constructor(
    @inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly findProfiles: FindProfilesUseCase,
  ) {}

  async execute({ limit, after }: ListUsersDto): Promise<UserListResponseDto> {
    // One more than the page, to know whether another follows it.
    const found = await this.users.list({ limit: limit + 1, after })
    const page = found.slice(0, limit)
    const profiles = await this.findProfiles.execute(page.map((user) => user.id))

    return {
      data: page.map((user) => summarize(user, profiles.get(user.id)?.displayName ?? '')),
      nextCursor: found.length > limit ? (page.at(-1)?.id ?? null) : null,
    }
  }
}

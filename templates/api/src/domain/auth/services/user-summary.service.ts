import type { UserResponseDto } from '@/domain/auth/dto/user-response.dto'
import type { User } from '@/domain/auth/entities/user.entity'

// An account and the name its profile gives it, as the staff who manage accounts see them.
export function summarize(user: User, displayName: string): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    displayName,
    roles: user.roles,
    mustChangePassword: user.mustChangePassword,
    disabledAt: user.disabledAt,
    createdAt: user.createdAt,
  }
}

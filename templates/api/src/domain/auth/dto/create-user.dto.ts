import { z } from 'zod'
import { ROLES } from '@/domain/auth/entities/user.entity'
import { DISPLAY_NAME_MAX } from '@/domain/users/entities/profile.entity'

export const createUserSchema = z.strictObject({
  name: z.string().trim().min(1).max(DISPLAY_NAME_MAX),
  email: z.email().max(254),
  roles: z.array(z.enum(ROLES)).max(ROLES.length),
})

export type CreateUserDto = z.infer<typeof createUserSchema>

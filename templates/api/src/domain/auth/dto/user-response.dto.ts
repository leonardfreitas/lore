import { z } from 'zod'
import { ROLES } from '@/domain/auth/entities/user.entity'

// An account as the staff who manage it see it.
export const userResponseSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
  roles: z.array(z.enum(ROLES)),
  mustChangePassword: z.boolean(),
  disabledAt: z.date().nullable(),
  createdAt: z.date(),
})

export const userListResponseSchema = z.object({
  data: z.array(userResponseSchema),
  nextCursor: z.uuid().nullable(),
})

// Shown once, to the staff member who created or reset the account, and kept nowhere in clear.
export const temporaryPasswordResponseSchema = z.object({ temporaryPassword: z.string() })

export const createdUserResponseSchema = z.object({
  user: userResponseSchema,
  temporaryPassword: z.string(),
})

export type UserResponseDto = z.infer<typeof userResponseSchema>
export type UserListResponseDto = z.infer<typeof userListResponseSchema>
export type TemporaryPasswordResponseDto = z.infer<typeof temporaryPasswordResponseSchema>
export type CreatedUserResponseDto = z.infer<typeof createdUserResponseSchema>

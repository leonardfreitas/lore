import { z } from 'zod'
import { ROLES } from '@/domain/auth/entities/user.entity'

// Each field is a change of its own: roles replace the ones the user holds, and `disabled` disables or enables.
export const updateUserSchema = z.strictObject({
  roles: z.array(z.enum(ROLES)).max(ROLES.length).optional(),
  disabled: z.boolean().optional(),
})

export type UpdateUserDto = z.infer<typeof updateUserSchema>

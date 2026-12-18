import { z } from 'zod'

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  password: z.string().min(8).max(128),
})

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>

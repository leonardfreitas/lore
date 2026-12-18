import { z } from 'zod'

export const listUsersSchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  after: z.uuid().optional(),
})

export type ListUsersDto = z.infer<typeof listUsersSchema>

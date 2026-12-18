import { z } from 'zod'
import { PERMISSIONS } from '@/domain/auth/entities/user.entity' // lore:staff

export const sessionResponseSchema = z.object({
  user: z.object({
    id: z.uuid(),
    // biome-ignore format: one member a line, so cutting a feature cuts its own
    email: z.union([
      z.string(),
      z.null(), // lore:phone-code
    ]),
    phone: z.string().nullable(), // lore:phone-code
    // lore:staff
    // What the account may do, for a client to show what it offers; the API checks again on every route.
    permissions: z.array(z.enum(PERMISSIONS)),
    // A temporary password to replace before anything else, which every other route refuses until then.
    mustChangePassword: z.boolean(),
    // lore:end-staff
  }),
})

export type SessionResponseDto = z.infer<typeof sessionResponseSchema>

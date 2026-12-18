import { EntitySchema } from '@mikro-orm/core'
import { User } from '@/domain/auth/entities/user.entity'

export const UserSchema = new EntitySchema({
  class: User,
  // lore:phone-code
  // An account is reached by one of them at least.
  checks: [
    { name: 'user_email_or_phone_check', expression: `"email" is not null or "phone" is not null` },
  ],
  // lore:end-phone-code
  properties: {
    id: { type: 'uuid', primary: true, defaultRaw: 'uuidv7()' },
    email: {
      type: 'text',
      unique: true,
      nullable: true, // lore:phone-code
    },
    // lore:phone-code
    phone: { type: 'text', unique: true, nullable: true },
    phoneVerifiedAt: { type: 'datetime', nullable: true },
    // lore:end-phone-code
    passwordHash: { type: 'text', nullable: true }, // lore:password
    emailVerifiedAt: { type: 'datetime', nullable: true },
    // lore:staff
    roles: { type: 'array', defaultRaw: `'{}'` },
    mustChangePassword: { type: 'boolean', defaultRaw: 'false' },
    disabledAt: { type: 'datetime', nullable: true },
    // lore:end-staff
    createdAt: { type: 'datetime', onCreate: () => new Date(), defaultRaw: 'now()' },
    updatedAt: {
      type: 'datetime',
      onCreate: () => new Date(),
      onUpdate: () => new Date(),
      defaultRaw: 'now()',
    },
  },
})

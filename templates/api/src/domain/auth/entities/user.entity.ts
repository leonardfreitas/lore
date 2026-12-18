// Where an account is reached: an email, or a phone in E.164.
// biome-ignore format: one member a line, so cutting a feature cuts its own
export type Address =
  | { email: string }
  | { phone: string } // lore:phone-code

// lore:staff
// What each role may do. A user holds a list of roles and may do what any of them grants; the API asks for a
// permission, never for a role, so a new role is one line here and no check elsewhere changes.
export const ROLES = ['admin', 'member'] as const

export const PERMISSIONS = ['users:manage'] as const

export type Role = (typeof ROLES)[number]

export type Permission = (typeof PERMISSIONS)[number]

const GRANTS: Record<Role, readonly Permission[]> = {
  admin: ['users:manage'],
  member: [],
}

// lore:end-staff
export class User {
  id: string
  // biome-ignore format: one member a line, so cutting a feature cuts its own
  email:
    | string
    | null // lore:phone-code
  // lore:phone-code
  // In E.164, as an SMS is addressed. An account created by an email code has none until it adds one.
  phone: string | null = null
  phoneVerifiedAt: Date | null = null
  // lore:end-phone-code
  // lore:password
  // Null for an account that never chose one: created by a provider or a code, or voided by someone proving the inbox.
  passwordHash: string | null = null
  // lore:end-password
  emailVerifiedAt: Date | null = null
  // lore:staff
  roles: Role[] = []
  // A temporary password, set by the staff, is replaced before the account may do anything else.
  mustChangePassword = false
  // A disabled account signs in as a wrong password does, and keeps its history.
  disabledAt: Date | null = null
  // lore:end-staff
  createdAt: Date
  updatedAt: Date

  constructor(address: Address) {
    // lore:phone-code
    // Reached by the phone that proved itself, and by no email until one is added.
    if ('phone' in address) {
      this.email = null
      this.phone = address.phone
      return
    }

    // lore:end-phone-code
    this.email = User.normalizeEmail(address.email)
  }

  // One address, one account: `Ana@Example.com ` and `ana@example.com` are the same person.
  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

  verifyEmail(now: Date): void {
    this.emailVerifiedAt ??= now
  }

  // Someone other than the account's creator proved the inbox is theirs: a provider said so, or a code sent there
  // came back. An account nobody had confirmed belongs to them, not to whoever registered the address first. True
  // when it was unconfirmed, so the caller ends every session that may not be theirs.
  proveEmail(now: Date): boolean {
    if (this.emailVerifiedAt !== null) {
      return false
    }

    this.passwordHash = null // lore:password
    this.emailVerifiedAt = now
    return true
  }

  // A code sent to the new address came back to this account's owner, so it is theirs, and confirmed.
  changeEmail(email: string, now: Date): void {
    this.email = User.normalizeEmail(email)
    this.emailVerifiedAt = now
  }

  // lore:phone-code
  changePhone(phone: string, now: Date): void {
    this.phone = phone
    this.phoneVerifiedAt = now
  }

  // A code sent to the phone came back. Only ever set by such a code, so nobody else can have claimed it first.
  verifyPhone(now: Date): void {
    this.phoneVerifiedAt ??= now
  }
  // lore:end-phone-code

  // lore:password
  changePassword(passwordHash: string): void {
    this.passwordHash = passwordHash
    this.mustChangePassword = false // lore:staff
  }
  // lore:end-password

  // lore:staff
  // A password the staff chose, shown once to whoever created or reset the account: its owner replaces it first.
  setTemporaryPassword(passwordHash: string): void {
    this.passwordHash = passwordHash
    this.mustChangePassword = true
  }

  // Whether these roles grant it: the user's own, or the ones a change would give them.
  static grants(roles: readonly Role[], permission: Permission): boolean {
    return roles.some((role) => GRANTS[role].includes(permission))
  }

  permissions(): Permission[] {
    return [...new Set(this.roles.flatMap((role) => GRANTS[role]))]
  }

  can(permission: Permission): boolean {
    return User.grants(this.roles, permission)
  }

  // Whether this user holds every permission those roles grant: nobody gives a role, or changes an account, that
  // holds more than they do.
  holdsAll(roles: readonly Role[]): boolean {
    return roles.every((role) => GRANTS[role].every((permission) => this.can(permission)))
  }

  changeRoles(roles: readonly Role[]): void {
    this.roles = [...new Set(roles)]
  }

  disable(now: Date): void {
    this.disabledAt ??= now
  }

  enable(): void {
    this.disabledAt = null
  }
  // lore:end-staff
}

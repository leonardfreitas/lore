'use client'

import type { Role } from '@/api-contract'
import { useMessages } from '@/i18n/i18n'

// What each role is called on screen. A role the project adds is named here and in the messages.
export function useRoleNames(): Record<Role, string> {
  const messages = useMessages()

  return { admin: messages.users.admin, member: messages.users.member }
}

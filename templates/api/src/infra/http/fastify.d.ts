import type { DependencyContainer } from 'tsyringe'
import type { Permission } from '@/domain/auth/entities/user.entity' // lore:staff
import type { Locale } from '@/i18n/locales'

declare module 'fastify' {
  interface FastifyInstance {
    container: DependencyContainer
  }

  interface FastifyContextConfig {
    public?: boolean
    // lore:staff
    // A route an account may call before it replaces its temporary password: that change, the session, sign-out.
    temporaryPassword?: boolean
    // lore:end-staff
  }

  interface FastifyRequest {
    // lore:sign-in
    user?: {
      id: string
      permissions: Permission[] // lore:staff
    }
    sessionId?: string
    // lore:end-sign-in
    // lore:multi-language
    // The language the request asks for, among the project's: see hooks/locale.hook.ts.
    locale: Locale
    // lore:end-multi-language
  }
}

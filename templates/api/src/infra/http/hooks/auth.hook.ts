import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ACCESS_TOKENS, type AccessTokens } from '@/domain/auth/ports/access-tokens.port'
import type { Permission } from '@/domain/auth/entities/user.entity' // lore:staff
import { PasswordChangeRequiredError } from '@/domain/auth/errors/password-change-required.error' // lore:staff
import { CheckAccessUseCase } from '@/domain/auth/use-cases/check-access.use-case'
import { HttpError } from '@/infra/http/errors/http-error'

export const ACCESS_COOKIE = 'access_token'

// The web sends a cookie the browser keeps; a native app and an MCP client send a bearer token.
function tokenOf(request: FastifyRequest): string | undefined {
  const bearer = /^Bearer (.+)$/i.exec(request.headers.authorization ?? '')?.[1]

  return bearer ?? request.cookies[ACCESS_COOKIE]
}

export function registerAuthHook(app: FastifyInstance): void {
  const tokens = app.container.resolve<AccessTokens>(ACCESS_TOKENS)

  app.addHook('preHandler', async (request) => {
    // An unknown route answers 404, not 401: there is nothing there to protect.
    if (request.is404) {
      return
    }

    const token = tokenOf(request)
    const verified = token === undefined ? null : await tokens.verify(token)
    // The signature says who signed in; the session says whether they still are.
    const access =
      verified === null ? null : await app.container.resolve(CheckAccessUseCase).execute(verified)
    const open = request.routeOptions.config.public === true

    request.user =
      access === null
        ? undefined
        : {
            id: access.userId,
            permissions: access.permissions, // lore:staff
          }
    request.sessionId = access?.sessionId

    if (!open && access === null) {
      throw new HttpError(401, 'Unauthorized')
    }

    // lore:staff
    // A temporary password is replaced before anything else: only the routes that do it, read the session or sign
    // out answer until then.
    if (!open && access?.mustChangePassword === true && request.routeOptions.config.temporaryPassword !== true) {
      throw new PasswordChangeRequiredError()
    }
    // lore:end-staff
  })
}

export function currentUser(request: FastifyRequest): NonNullable<FastifyRequest['user']> {
  if (request.user === undefined) {
    throw new HttpError(401, 'Unauthorized')
  }

  return request.user
}

export function currentSession(request: FastifyRequest): string {
  if (request.sessionId === undefined) {
    throw new HttpError(401, 'Unauthorized')
  }

  return request.sessionId
}

// lore:staff
// Refuses a signed-in user whose roles do not grant the permission. Ask for a permission, never for a role.
export function requirePermission(request: FastifyRequest, permission: Permission): void {
  if (!currentUser(request).permissions.includes(permission)) {
    throw new HttpError(403, 'Forbidden')
  }
}
// lore:end-staff

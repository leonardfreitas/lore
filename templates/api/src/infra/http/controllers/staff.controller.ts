import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { createUserSchema } from '@/domain/auth/dto/create-user.dto'
import { listUsersSchema } from '@/domain/auth/dto/list-users.dto'
import { updateUserSchema } from '@/domain/auth/dto/update-user.dto'
import {
  createdUserResponseSchema,
  temporaryPasswordResponseSchema,
  userListResponseSchema,
  userResponseSchema,
} from '@/domain/auth/dto/user-response.dto'
import { CreateUserUseCase } from '@/domain/auth/use-cases/create-user.use-case'
import { ListUsersUseCase } from '@/domain/auth/use-cases/list-users.use-case'
import { ResetUserPasswordUseCase } from '@/domain/auth/use-cases/reset-user-password.use-case'
import { UpdateUserUseCase } from '@/domain/auth/use-cases/update-user.use-case'
import { currentUser, requirePermission } from '@/infra/http/hooks/auth.hook'

const params = z.strictObject({ id: z.uuid() })

// The accounts, as the staff who manage them see them: opened with a temporary password, given roles, disabled in
// place of deleted, and handed a new temporary password when one is lost.
export async function staffController(fastify: FastifyInstance): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>()

  // Every route here, after the session hook has said who is asking.
  app.addHook('preHandler', async (request) => requirePermission(request, 'users:manage'))

  app.get(
    '/',
    {
      schema: {
        tags: ['users'],
        querystring: listUsersSchema,
        response: { 200: userListResponseSchema },
      },
    },
    async (request) => app.container.resolve(ListUsersUseCase).execute(request.query),
  )

  app.post(
    '/',
    {
      schema: {
        tags: ['users'],
        body: createUserSchema,
        response: { 201: createdUserResponseSchema },
      },
    },
    async (request, reply) =>
      reply
        .code(201)
        .send(
          await app.container
            .resolve(CreateUserUseCase)
            .execute(request.body, currentUser(request).id),
        ),
  )

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['users'],
        params,
        body: updateUserSchema,
        response: { 200: userResponseSchema },
      },
    },
    async (request) =>
      app.container
        .resolve(UpdateUserUseCase)
        .execute(currentUser(request).id, request.params.id, request.body),
  )

  app.post(
    '/:id/password',
    {
      schema: {
        tags: ['users'],
        params,
        response: { 200: temporaryPasswordResponseSchema },
      },
    },
    async (request) =>
      app.container
        .resolve(ResetUserPasswordUseCase)
        .execute(currentUser(request).id, request.params.id),
  )
}

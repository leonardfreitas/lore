import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod' // lore:sign-up
import { changePasswordSchema } from '@/domain/auth/dto/change-password.dto'
import { signInSchema } from '@/domain/auth/dto/sign-in.dto'
import { signUpSchema } from '@/domain/auth/dto/sign-up.dto' // lore:sign-up
import { tokensResponseSchema } from '@/domain/auth/dto/tokens-response.dto'
import { ChangePasswordUseCase } from '@/domain/auth/use-cases/change-password.use-case'
import { SignInUseCase } from '@/domain/auth/use-cases/sign-in.use-case'
import { SignUpUseCase } from '@/domain/auth/use-cases/sign-up.use-case' // lore:sign-up
import { ENV, type Env } from '@/infra/config/env'
import { ATTEMPTS } from '@/infra/http/controllers/auth.controller'
import { currentUser } from '@/infra/http/hooks/auth.hook'
import { sessionDelivery } from '@/infra/http/session-delivery'

// lore:sign-up
const verificationRequiredSchema = z.object({ verificationRequired: z.literal(true) })

// lore:end-sign-up
// lore:sign-up
// An account with a password: created here, signed into with it, and its password changed by the signed-in owner.
// lore:end-sign-up
// lore:staff
// An account with a password, which the staff open: signed into with it, and its password changed by its owner.
// lore:end-staff
export async function passwordController(fastify: FastifyInstance): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>()
  const { deliver } = sessionDelivery(app.container.resolve<Env>(ENV))

  // lore:sign-up
  app.post(
    '/sign-up',
    {
      config: { public: true, ...ATTEMPTS },
      schema: {
        tags: ['auth'],
        body: signUpSchema,
        response: { 201: z.union([tokensResponseSchema, verificationRequiredSchema]) },
      },
    },
    async (request, reply) => {
      const tokens = await app.container
        .resolve(SignUpUseCase)
        .execute({ ...request.body, locale: request.body.locale ?? request.locale })

      // No session until the address is confirmed: the client asks for the code next.
      if (tokens === null) {
        return reply.code(201).send({ verificationRequired: true })
      }

      return deliver(request, reply, tokens, 201)
    },
  )

  // lore:end-sign-up
  app.post(
    '/sign-in',
    {
      config: { public: true, ...ATTEMPTS },
      schema: { tags: ['auth'], body: signInSchema, response: { 200: tokensResponseSchema } },
    },
    async (request, reply) =>
      deliver(
        request,
        reply,
        await app.container.resolve(SignInUseCase).execute(request.body),
        200,
      ),
  )

  app.post(
    '/password',
    {
      config: {
        ...ATTEMPTS,
        temporaryPassword: true, // lore:staff
      },
      schema: {
        tags: ['auth'],
        body: changePasswordSchema,
        response: { 200: tokensResponseSchema },
      },
    },
    async (request, reply) =>
      deliver(
        request,
        reply,
        await app.container
          .resolve(ChangePasswordUseCase)
          .execute(currentUser(request).id, request.body),
        200,
      ),
  )
}

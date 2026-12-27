import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { PruneSessionsUseCase } from '@/domain/auth/use-cases/prune-sessions.use-case'
import { ENV, type Env } from '@/infra/config/env'
import { carriesToken } from '@/infra/http/bearer'
import { HttpError } from '@/infra/http/errors/http-error'

// What only a worker calls: the API's own work, run on a schedule or from a queue
// (.lore/features/workers/worker/worker.md). A person's session never reaches these routes, and without WORKER_TOKEN,
// or with another token, they answer 404, so nothing says they exist.
export async function internalController(fastify: FastifyInstance): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>()
  const env = app.container.resolve<Env>(ENV)

  app.addHook('preHandler', async (request) => {
    if (!carriesToken(request, env.WORKER_TOKEN)) {
      throw new HttpError(404, 'Not Found')
    }
  })

  app.post(
    '/sessions/prune',
    {
      config: { public: true },
      schema: { hide: true, response: { 200: z.object({ deleted: z.number().int() }) } },
    },
    async () => app.container.resolve(PruneSessionsUseCase).execute(),
  )
}

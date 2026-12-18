import { timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { PruneSessionsUseCase } from '@/domain/auth/use-cases/prune-sessions.use-case'
import { ENV, type Env } from '@/infra/config/env'
import { HttpError } from '@/infra/http/errors/http-error'

// Whether the request carries the worker's token. Compared in constant time, so the answer's timing says nothing of
// how much of a guess was right.
function fromWorker(request: FastifyRequest, token: string | undefined): boolean {
  const sent = /^Bearer (.+)$/i.exec(request.headers.authorization ?? '')?.[1]

  if (token === undefined || sent === undefined) {
    return false
  }

  const expected = Buffer.from(token)
  const actual = Buffer.from(sent)

  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

// What only a worker calls: the API's own work, run on a schedule or from a queue
// (.lore/features/workers/worker/worker.md). A person's session never reaches these routes, and without WORKER_TOKEN,
// or with another token, they answer 404, so nothing says they exist.
export async function internalController(fastify: FastifyInstance): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>()
  const env = app.container.resolve<Env>(ENV)

  app.addHook('preHandler', async (request) => {
    if (!fromWorker(request, env.WORKER_TOKEN)) {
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

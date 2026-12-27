import type { FastifyInstance } from 'fastify'
import { carriesToken } from '@/infra/http/bearer'
import { HttpError } from '@/infra/http/errors/http-error'

// What stays open without the token: health and readiness, which the platform probes, and the documentation, which
// only development serves.
const OPEN = ['/api/health', '/api/docs']

function under(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

// A basic API is called by the project's first API alone (.lore/features/apis/api/wiring.md). Every route under /api
// answers 404 without SERVICE_TOKEN, with another token, or when the API has none, so nothing says it exists. Read
// from the route matched, not the URL sent, so no spelling of a path slips past it.
export function registerServiceToken(app: FastifyInstance, token: string | undefined): void {
  app.addHook('onRequest', async (request) => {
    const route = request.routeOptions.url

    if (
      route !== undefined &&
      under(route, '/api') &&
      !OPEN.some((prefix) => under(route, prefix)) &&
      !carriesToken(request, token)
    ) {
      throw new HttpError(404, 'Not Found')
    }
  })
}

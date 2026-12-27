import { randomUUID } from 'node:crypto'
import cookie from '@fastify/cookie' // lore:sign-in
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { EntityManager } from '@mikro-orm/postgresql'
import Fastify, { type FastifyInstance } from 'fastify'
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod'
import type { DependencyContainer } from 'tsyringe'
// lore:single-language
// import { z } from 'zod'
// lore:end-single-language
import { ENV, type Env } from '@/infra/config/env'
import { authController } from '@/infra/http/controllers/auth.controller' // lore:sign-in
import { authEmailController } from '@/infra/http/controllers/auth-email.controller' // lore:email
import { emailChangeController } from '@/infra/http/controllers/email-change.controller' // lore:mail
import { emailCodeController } from '@/infra/http/controllers/email-code.controller' // lore:email-code
import { healthController } from '@/infra/http/controllers/health.controller'
import { internalController } from '@/infra/http/controllers/internal.controller' // lore:sign-in
import { mcpController } from '@/infra/http/controllers/mcp.controller' // lore:mcp
import { oauthController } from '@/infra/http/controllers/oauth.controller' // lore:mcp
import { passwordController } from '@/infra/http/controllers/password.controller' // lore:password
import { phoneChangeController } from '@/infra/http/controllers/phone-change.controller' // lore:sms
import { phoneCodeController } from '@/infra/http/controllers/phone-code.controller' // lore:phone-code
import { socialController } from '@/infra/http/controllers/social.controller' // lore:social
import { staffController } from '@/infra/http/controllers/staff.controller' // lore:staff
import { usersController } from '@/infra/http/controllers/users.controller' // lore:sign-in
import { registerErrorHandler } from '@/infra/http/errors/error-handler'
import { registerAuthHook } from '@/infra/http/hooks/auth.hook' // lore:sign-in
import { registerLocale } from '@/infra/http/hooks/locale.hook' // lore:multi-language
import { registerOriginCheck } from '@/infra/http/hooks/origin.hook' // lore:sign-in
import { registerRequestContext } from '@/infra/http/hooks/request-context.hook'
// lore:basic-api
// import { registerServiceToken } from '@/infra/http/hooks/service-token.hook'
// lore:end-basic-api

const DOCS = '/api/docs'
const VERSIONED = '/api/v'

function logger(env: Env) {
  if (env.NODE_ENV === 'test') {
    return false
  }

  return {
    level: env.LOG_LEVEL,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
  }
}

function requireResponseSchemas(app: FastifyInstance): void {
  // Without a response schema Fastify falls back to JSON.stringify, and every column of the entity leaves.
  app.addHook('onRoute', (route) => {
    if (route.url.startsWith(VERSIONED) && route.schema?.response === undefined) {
      throw new Error(`${String(route.method)} ${route.url} declares no response schema`)
    }
  })
}

async function registerDocs(app: FastifyInstance): Promise<void> {
  // The UI's own routes are declared by the plugin, which cannot be told they are public.
  app.addHook('onRoute', (route) => {
    if (route.url.startsWith(DOCS)) {
      route.config = { ...route.config, public: true }
    }
  })

  await app.register(swagger, {
    openapi: { info: { title: 'API', version: '1' } },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: DOCS })
}

export async function buildApp(container: DependencyContainer): Promise<FastifyInstance> {
  const env = container.resolve<Env>(ENV)
  const app = Fastify({
    logger: logger(env),
    trustProxy: env.TRUST_PROXY,
    requestIdHeader: 'x-request-id',
    genReqId: () => randomUUID(),
  })

  app.decorate('container', container)
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  registerErrorHandler(app)
  requireResponseSchemas(app)
  registerRequestContext(app, container.resolve(EntityManager))
  // lore:multi-language
  // Before anything that may refuse the request, so the refusal is written in its language.
  registerLocale(app)
  // lore:end-multi-language
  // lore:single-language
  // // zod writes its own messages, for what a request's body or query is refused, in the project's language.
  // z.config(z.locales.en()) // lore:en
  // z.config(z.locales.pt()) // lore:pt-BR
  // z.config(z.locales.es()) // lore:es-419
  // lore:end-single-language

  await app.register(cors, {
    origin: env.WEB_ORIGIN,
    credentials: true,
    // Without a list, only the CORS-safelisted GET, HEAD and POST pass a preflight.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    exposedHeaders: ['X-Request-Id'],
  })

  await app.register(cookie) // lore:sign-in
  // Off by default: a route opts in through its config, so only the routes that take a secret are limited.
  await app.register(rateLimit, { global: false })
  registerOriginCheck(app, env.WEB_ORIGIN) // lore:sign-in

  if (env.NODE_ENV !== 'production') {
    await registerDocs(app)
  }

  // lore:basic-api
  // // Only the project's first API calls this one: before every route, so none is left open.
  // registerServiceToken(app, env.SERVICE_TOKEN)
  // lore:end-basic-api

  // lore:sign-in
  registerAuthHook(app)

  await app.register(authController, { prefix: '/api/auth' })
  await app.register(passwordController, { prefix: '/api/auth' }) // lore:password
  await app.register(authEmailController, { prefix: '/api/auth' }) // lore:email
  await app.register(emailCodeController, { prefix: '/api/auth' }) // lore:email-code
  await app.register(phoneCodeController, { prefix: '/api/auth' }) // lore:phone-code
  await app.register(socialController, { prefix: '/api/auth/social' }) // lore:social
  // lore:end-sign-in
  await app.register(healthController, { prefix: '/api/health' })
  // lore:sign-in
  await app.register(internalController, { prefix: '/api/internal' })
  await app.register(usersController, { prefix: '/api/v1/users' })
  await app.register(staffController, { prefix: '/api/v1/users' }) // lore:staff
  await app.register(emailChangeController, { prefix: '/api/v1/users/me' }) // lore:mail
  await app.register(phoneChangeController, { prefix: '/api/v1/users/me' }) // lore:sms
  // lore:mcp
  await app.register(oauthController)
  await app.register(mcpController, { prefix: '/api/mcp' })
  // lore:end-mcp
  // lore:end-sign-in

  return app
}

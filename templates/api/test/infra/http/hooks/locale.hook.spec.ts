import { testApp } from '@test/support/test-app'
import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { DomainError } from '@/domain/shared/errors/domain-error'
import { BASE_LOCALE, LOCALES } from '@/i18n/locales'
import { messagesFor } from '@/i18n/messages'
import { ZOD_MESSAGES } from '@/infra/http/hooks/locale.hook'

// A refusal named by one of the API's messages, as a use case throws one.
class RefusedError extends DomainError {
  readonly kind = 'invalid'
  override readonly text = 'invalidValue'
}

const body = z.object({ displayName: z.string().max(80) }).strict()

let app: FastifyInstance

beforeEach(async () => {
  ;({ app } = await testApp())

  // Routes of the test's own, so the languages are proved whichever routes the API has.
  app.post('/refused', { config: { public: true } }, async () => {
    throw new RefusedError()
  })
  app.post('/named', { config: { public: true }, schema: { body } }, async () => ({}))
})

afterEach(async () => {
  await app.close()
})

describe('the language of an answer', () => {
  it('writes a refusal in the language the request asks for, as the project speaks it', async () => {
    for (const locale of LOCALES) {
      const response = await app.inject({
        method: 'POST',
        url: '/refused',
        headers: { 'accept-language': `x-none, ${locale.toLowerCase()};q=0.8` },
      })

      expect(response.statusCode).toBe(422)
      expect(response.json().detail).toBe(messagesFor(locale).errors.invalidValue)
    }
  })

  it('writes it in the base when the request asks for nothing the project speaks', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/refused',
      headers: { 'accept-language': 'x-none' },
    })

    expect(response.json().detail).toBe(messagesFor(BASE_LOCALE).errors.invalidValue)
  })

  it('has zod write each field’s message in that language, with the value it refused', async () => {
    const payload = { displayName: 'x'.repeat(81), role: 'admin' }

    for (const locale of LOCALES) {
      const response = await app.inject({
        method: 'POST',
        url: '/named',
        headers: { 'accept-language': locale },
        payload,
      })
      const expected = body.safeParse(payload, { error: ZOD_MESSAGES[locale] })

      expect(response.json()).toMatchObject({
        detail: messagesFor(locale).errors.validationFailed,
        errors: {
          displayName: [expected.error?.issues.find((issue) => issue.code === 'too_big')?.message],
          role: [messagesFor(locale).errors.unrecognizedKey],
        },
      })
    }
  })
})

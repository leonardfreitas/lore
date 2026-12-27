import { timingSafeEqual } from 'node:crypto'
import type { FastifyRequest } from 'fastify'

// Whether the request carries this token as `Authorization: Bearer <token>`; never, when the token is unset. Compared
// in constant time, so the answer's timing says nothing of how much of a guess was right.
export function carriesToken(request: FastifyRequest, token: string | undefined): boolean {
  const sent = /^Bearer (.+)$/i.exec(request.headers.authorization ?? '')?.[1]

  if (token === undefined || sent === undefined) {
    return false
  }

  const expected = Buffer.from(token)
  const actual = Buffer.from(sent)

  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

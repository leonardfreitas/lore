import { fakeTransport, json } from '@test/support/fake-transport'
import { messages } from '@test/support/messages'
import { renderAt } from '@test/support/render'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Profile } from '@/api-contract'
import { SignedIn } from '@/features/auth/signed-in'
import { Account } from '@/features/profile/account'
import { BASE_LOCALE } from '@/i18n/locales'

const profile: Profile = {
  id: 'profile-1',
  userId: 'user-1',
  displayName: 'Bia',
  locale: BASE_LOCALE,
  timezone: 'UTC',
  createdAt: '2026-11-13T12:00:00.000Z',
  updatedAt: '2026-11-13T12:00:00.000Z',
}

describe('a temporary password', () => {
  it('is replaced before anything else, and the account opens once it is', async () => {
    const visitor = userEvent.setup()
    const sent: unknown[] = []
    let temporary = true

    renderAt(
      '/account',
      <SignedIn>
        <Account />
      </SignedIn>,
      fakeTransport({
        'GET /api/auth/session': () =>
          json(200, {
            user: {
              id: 'user-1',
              email: 'bia@example.com',
              permissions: [],
              mustChangePassword: temporary,
            },
          }),
        'GET /api/v1/users/me': () => json(200, profile),
        'POST /api/auth/password': async (request) => {
          sent.push(await request.json())
          temporary = false
          return new Response(null, { status: 204 })
        },
      }),
    )

    await visitor.type(
      await screen.findByLabelText(messages.auth.temporaryPassword.current),
      'k7mq-x3vd-9hfw-p2tn',
    )
    await visitor.type(
      screen.getByLabelText(messages.auth.temporaryPassword.new),
      'correct-horse-battery',
    )
    await visitor.click(
      screen.getByRole('button', { name: messages.auth.temporaryPassword.submit }),
    )

    expect(await screen.findByLabelText(messages.profile.displayName)).toBeInTheDocument()
    expect(sent).toEqual([
      { currentPassword: 'k7mq-x3vd-9hfw-p2tn', password: 'correct-horse-battery' },
    ])
  })
})

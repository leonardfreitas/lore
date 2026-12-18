import { fakeTransport, json } from '@test/support/fake-transport'
import { messages } from '@test/support/messages'
import { renderIsland } from '@test/support/render'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Profile } from '@/api-contract'
import { Account } from '@/features/profile/account'
import { BASE_LOCALE } from '@/i18n/locales'

const profile: Profile = {
  id: 'profile-1',
  userId: 'user-1',
  displayName: 'Ana',
  locale: BASE_LOCALE,
  timezone: 'UTC',
  createdAt: '2026-09-14T12:57:24.057Z',
  updatedAt: '2026-09-14T12:57:24.057Z',
}

// A signed-in person, with the password route answering as the test says.
function app(password: () => Response) {
  const sent: unknown[] = []
  const transport = fakeTransport({
    'GET /api/auth/session': () =>
      json(200, { user: { id: 'user-1', email: 'ana@example.com', phone: null } }),
    'GET /api/v1/users/me': () => json(200, profile),
    'POST /api/auth/password': async (request) => {
      sent.push(await request.json())
      return password()
    },
  })

  return { sent, transport }
}

async function change(current: string, next: string) {
  const visitor = userEvent.setup()

  await visitor.type(await screen.findByLabelText(messages.profile.password.current), current)
  await visitor.type(screen.getByLabelText(messages.profile.password.new), next)
  await visitor.click(screen.getByRole('button', { name: messages.profile.password.submit }))
}

describe('the password form', () => {
  it('changes the password with the current one, and says the other sessions ended', async () => {
    const { sent, transport } = app(() => new Response(null, { status: 200 }))

    renderIsland('/account', Account, transport)
    await change('correct-horse-battery', 'a-whole-new-passphrase')

    expect(await screen.findByText(messages.profile.password.changed)).toBeInTheDocument()
    expect(sent).toEqual([
      { currentPassword: 'correct-horse-battery', password: 'a-whole-new-passphrase' },
    ])
  })

  it('shows what the API says about a wrong current password', async () => {
    const { transport } = app(() =>
      json(
        422,
        {
          status: 422,
          title: 'Unprocessable Content',
          detail: 'That is not your current password',
          code: 'invalid_current_password',
        },
        'application/problem+json',
      ),
    )

    renderIsland('/account', Account, transport)
    await change('not-mine', 'a-whole-new-passphrase')

    expect(await screen.findByText('That is not your current password')).toBeInTheDocument()
    expect(screen.queryByText(messages.profile.password.changed)).not.toBeInTheDocument()
  })
})

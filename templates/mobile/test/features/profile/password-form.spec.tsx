import { QueryClientProvider } from '@tanstack/react-query'
import { API_URL, fakeTransport, json } from '@test/support/fake-transport'
import { memoryTokenStore } from '@test/support/memory-token-store'
import { messages } from '@test/support/messages'
import { createTestQueryClient } from '@test/support/query-client'
import { render, screen, userEvent } from '@testing-library/react-native'
import { createAuthClient } from '@/api-contract'
import { PasswordForm } from '@/features/profile/password-form'

const NEW_TOKENS = { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900 }

// A signed-in person, with the password route answering as the test says.
async function renderPassword(password: (request: Request) => Response | Promise<Response>) {
  const tokens = memoryTokenStore({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    expiresIn: 900,
  })
  const transport = fakeTransport({ 'POST /api/auth/password': password })
  const auth = createAuthClient({ baseUrl: API_URL, fetch: transport, tokens })

  await render(
    <QueryClientProvider client={createTestQueryClient()}>
      <PasswordForm auth={auth} />
    </QueryClientProvider>,
  )

  return { tokens }
}

async function change(current: string, next: string) {
  const user = userEvent.setup()

  await user.type(screen.getByLabelText(messages.profile.password.current), current)
  await user.type(screen.getByLabelText(messages.profile.password.new), next)
  await user.press(screen.getByRole('button', { name: messages.profile.password.submit }))
}

describe('the password form', () => {
  it('changes the password with the current one, and keeps the new tokens', async () => {
    const sent: unknown[] = []
    const { tokens } = await renderPassword(async (request) => {
      sent.push({ body: await request.json(), bearer: request.headers.get('authorization') })
      return json(200, NEW_TOKENS)
    })

    await change('correct-horse-battery', 'a-whole-new-passphrase')

    expect(await screen.findByText(messages.profile.password.changed)).toBeOnTheScreen()
    expect(sent).toEqual([
      {
        body: { currentPassword: 'correct-horse-battery', password: 'a-whole-new-passphrase' },
        bearer: 'Bearer access-1',
      },
    ])
    expect(await tokens.read()).toEqual(NEW_TOKENS)
  })

  it('shows what the API says about a wrong current password', async () => {
    await renderPassword(() =>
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

    await change('not-mine', 'a-whole-new-passphrase')

    expect(await screen.findByText('That is not your current password')).toBeOnTheScreen()
  })
})

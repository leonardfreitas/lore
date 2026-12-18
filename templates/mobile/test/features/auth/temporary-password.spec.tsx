import { QueryClientProvider } from '@tanstack/react-query'
import { API_URL, fakeTransport, json } from '@test/support/fake-transport'
import { memoryTokenStore } from '@test/support/memory-token-store'
import { messages } from '@test/support/messages'
import { createTestQueryClient } from '@test/support/query-client'
import { userEvent } from '@testing-library/react-native'
import { renderRouter, screen } from 'expo-router/testing-library'
import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { createAuthClient, createClient } from '@/api-contract'
import AuthenticatedLayout from '@/app/(app)/_layout'
import { ClientsProvider } from '@/features/clients/clients-context'

const TOKENS = { accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 900 }
const NEW_TOKENS = { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900 }

describe('a temporary password', () => {
  it('is replaced before anything else, the new tokens kept, and the app opens once it is', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    let temporary = true
    const tokens = memoryTokenStore(TOKENS)
    const transport = fakeTransport({
      'GET /api/auth/session': () =>
        json(200, {
          user: {
            id: 'user-1',
            email: 'bia@example.com',
            permissions: [],
            mustChangePassword: temporary,
          },
        }),
      'POST /api/auth/password': async (request) => {
        sent.push(await request.json())
        temporary = false
        return json(200, NEW_TOKENS)
      },
    })
    const auth = createAuthClient({ baseUrl: API_URL, fetch: transport, tokens })
    const clients = { auth, api: createClient({ baseUrl: API_URL, fetch: auth.fetch }) }
    const queryClient = createTestQueryClient()

    function Providers({ children }: { children: ReactNode }) {
      return (
        <QueryClientProvider client={queryClient}>
          <ClientsProvider clients={clients}>{children}</ClientsProvider>
        </QueryClientProvider>
      )
    }

    await renderRouter(
      {
        '(app)/_layout': AuthenticatedLayout,
        '(app)/index': () => <Text>{messages.profile.title}</Text>,
      },
      { initialUrl: '/', wrapper: Providers },
    )

    await user.type(
      await screen.findByLabelText(messages.auth.temporaryPassword.current),
      'k7mq-x3vd-9hfw-p2tn',
    )
    await user.type(
      screen.getByLabelText(messages.auth.temporaryPassword.new),
      'correct-horse-battery',
    )
    await user.press(screen.getByRole('button', { name: messages.auth.temporaryPassword.submit }))

    expect(await screen.findByText(messages.profile.title)).toBeOnTheScreen()
    expect(sent).toEqual([
      { currentPassword: 'k7mq-x3vd-9hfw-p2tn', password: 'correct-horse-battery' },
    ])
    expect(await tokens.read()).toEqual(NEW_TOKENS)
  })
})

import { fakeTransport, json } from '@test/support/fake-transport'
import { messages } from '@test/support/messages'
import { renderIsland } from '@test/support/render'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { ManagedUser } from '@/api-contract'
import { Users } from '@/features/users/users'
import { format } from '@/i18n/locales'

const ana: ManagedUser = {
  id: 'user-1',
  email: 'ana@example.com',
  displayName: 'Ana',
  roles: ['admin'],
  mustChangePassword: false,
  disabledAt: null,
  createdAt: '2026-11-13T12:00:00.000Z',
}

const bia: ManagedUser = {
  ...ana,
  id: 'user-2',
  email: 'bia@example.com',
  displayName: 'Bia',
  roles: [],
}

const session = (permissions: string[]) =>
  json(200, { user: { id: 'user-1', email: ana.email, permissions, mustChangePassword: false } })

describe('managing the accounts', () => {
  it('opens an account and shows its temporary password once', async () => {
    const visitor = userEvent.setup()
    const sent: unknown[] = []

    renderIsland(
      '/users',
      Users,
      fakeTransport({
        'GET /api/auth/session': () => session(['users:manage']),
        'GET /api/v1/users': () => json(200, { data: [ana], nextCursor: null }),
        'POST /api/v1/users': async (request) => {
          sent.push(await request.json())
          return json(201, { user: bia, temporaryPassword: 'k7mq-x3vd-9hfw-p2tn' })
        },
      }),
    )

    await visitor.type(await screen.findByLabelText(messages.users.create.name), 'Bia')
    await visitor.type(screen.getByLabelText(messages.users.create.email), bia.email)
    await visitor.click(screen.getByRole('button', { name: messages.users.create.submit }))

    expect(
      await screen.findByText(
        format(messages.users.temporaryPassword, {
          email: bia.email,
          password: 'k7mq-x3vd-9hfw-p2tn',
        }),
      ),
    ).toBeInTheDocument()
    expect(sent).toEqual([{ name: 'Bia', email: bia.email, roles: ['member'] }])
  })

  it('disables another account, and offers nothing on its own', async () => {
    const visitor = userEvent.setup()
    const sent: unknown[] = []

    renderIsland(
      '/users',
      Users,
      fakeTransport({
        'GET /api/auth/session': () => session(['users:manage']),
        'GET /api/v1/users': () => json(200, { data: [bia, ana], nextCursor: null }),
        'PATCH /api/v1/users/user-2': async (request) => {
          sent.push(await request.json())
          return json(200, { ...bia, disabledAt: '2026-11-13T13:00:00.000Z' })
        },
      }),
    )

    const rows = await screen.findAllByRole('listitem')

    expect(within(rows[1] as HTMLElement).queryByRole('button')).not.toBeInTheDocument()

    await visitor.click(
      within(rows[0] as HTMLElement).getByRole('button', { name: messages.users.disable }),
    )

    await expect.poll(() => sent).toEqual([{ disabled: true }])
  })

  it('shows more accounts a page at a time', async () => {
    const visitor = userEvent.setup()

    renderIsland(
      '/users',
      Users,
      fakeTransport({
        'GET /api/auth/session': () => session(['users:manage']),
        'GET /api/v1/users': (request) =>
          new URL(request.url).searchParams.get('after') === 'user-2'
            ? json(200, { data: [ana], nextCursor: null })
            : json(200, { data: [bia], nextCursor: 'user-2' }),
      }),
    )

    await visitor.click(await screen.findByRole('button', { name: messages.users.more }))

    expect(await screen.findByText(ana.email)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: messages.users.more })).not.toBeInTheDocument()
  })

  it('says so to whoever may not manage them', async () => {
    renderIsland(
      '/users',
      Users,
      fakeTransport({
        'GET /api/auth/session': () => session([]),
      }),
    )

    expect(await screen.findByText(messages.users.notAllowed)).toBeInTheDocument()
  })
})

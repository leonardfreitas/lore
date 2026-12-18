import { createFileRoute } from '@tanstack/react-router'
import { ManageUsers } from '@/features/users/manage-users'
import { useMessages } from '@/i18n/i18n'

export const Route = createFileRoute('/_authenticated/users')({
  component: UsersPage,
})

function UsersPage() {
  const messages = useMessages()
  const { api, session } = Route.useRouteContext()

  return (
    <>
      <h1 className="text-2xl font-semibold">{messages.users.title}</h1>
      <ManageUsers api={api} session={session} />
    </>
  )
}

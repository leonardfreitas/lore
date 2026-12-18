import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type AuthClient, sessionQuery } from '@/api-contract'
import { useMessages } from '@/i18n/i18n'

// Offered to whoever may manage the accounts, and to nobody else.
export function ManageUsersLink({ auth }: { auth: Pick<AuthClient, 'getSession'> }) {
  const messages = useMessages()
  const session = useQuery(sessionQuery(auth))

  if (session.data?.user.permissions?.includes('users:manage') !== true) {
    return null
  }

  return (
    <Link to="/users" className="text-sm underline">
      {messages.users.manage}
    </Link>
  )
}

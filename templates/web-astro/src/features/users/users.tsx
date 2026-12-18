import { useQuery } from '@tanstack/react-query'
import { sessionQuery } from '@/api-contract'
import { useClients } from '@/features/clients/clients'
import { island } from '@/features/clients/island'
import { ManageUsers } from './manage-users'

function UsersPart() {
  const { api, auth } = useClients()
  const session = useQuery(sessionQuery(auth))

  return session.data ? <ManageUsers api={api} session={session.data} /> : null
}

export const Users = island(UsersPart, { signedIn: true })

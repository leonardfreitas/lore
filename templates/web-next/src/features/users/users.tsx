'use client'

import { useQuery } from '@tanstack/react-query'
import { sessionQuery } from '@/api-contract'
import { useClients } from '@/features/clients/clients'
import { ManageUsers } from './manage-users'

// The signed-in area renders this only once the session is known.
export function Users() {
  const { api, auth } = useClients()
  const session = useQuery(sessionQuery(auth))

  return session.data ? <ManageUsers api={api} session={session.data} /> : null
}

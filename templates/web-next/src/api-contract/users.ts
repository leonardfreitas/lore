import { infiniteQueryOptions } from '@tanstack/react-query'
import type { ApiClient } from './client'

// The API's roles, and the permissions they grant: a project that adds one on the API adds it here too.
export const ROLES = ['admin', 'member'] as const

export type Role = (typeof ROLES)[number]

export type Permission = 'users:manage'

// An account as the staff who manage it see it.
export type ManagedUser = {
  id: string
  email: string
  displayName: string
  roles: Role[]
  mustChangePassword: boolean
  disabledAt: string | null
  createdAt: string
}

export type ManagedUserPage = { data: ManagedUser[]; nextCursor: string | null }

export type CreateUserRequest = { name: string; email: string; roles: Role[] }

export type UpdateUserRequest = { roles?: Role[]; disabled?: boolean }

// The temporary password comes once, in this answer, and is kept nowhere.
export type CreatedUser = { user: ManagedUser; temporaryPassword: string }

// Newest first, a page at a time: each page names the cursor of the next, null on the last.
export const usersQuery = (client: ApiClient) =>
  infiniteQueryOptions({
    queryKey: ['users'],
    queryFn: ({ pageParam }) =>
      client.get<ManagedUserPage>(
        pageParam === null ? '/users' : `/users?${new URLSearchParams({ after: pageParam })}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  })

export const createUser = (client: ApiClient, request: CreateUserRequest) =>
  client.post<CreatedUser>('/users', request)

export const updateUser = (client: ApiClient, id: string, changes: UpdateUserRequest) =>
  client.patch<ManagedUser>(`/users/${id}`, changes)

export const resetUserPassword = (client: ApiClient, id: string) =>
  client.post<{ temporaryPassword: string }>(`/users/${id}/password`, undefined)

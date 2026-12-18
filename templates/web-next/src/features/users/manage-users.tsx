'use client'

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  type ApiClient,
  ApiError,
  type ManagedUser,
  ROLES,
  type Role,
  resetUserPassword,
  type Session,
  type UpdateUserRequest,
  updateUser,
  usersQuery,
} from '@/api-contract'
import { Button } from '@/components/ui/button'
import { format } from '@/i18n/locales'
import { useMessages } from '@/i18n/i18n'
import { CreateUserForm } from './create-user-form'
import { useRoleNames } from './role-names'

// A temporary password, shown to the staff member who asked for it and to nobody else, once.
type Notice = { email: string; password: string }

// The accounts, for whoever may manage them: opened with a temporary password, given roles, disabled in place of
// deleted, and handed a new temporary password. The API decides; the session only says what to offer.
export function ManageUsers({ api, session }: { api: ApiClient; session: Session }) {
  const messages = useMessages()
  const [notice, setNotice] = useState<Notice | null>(null)

  if (!session.user.permissions.includes('users:manage')) {
    return <p className="text-sm text-muted-foreground">{messages.users.notAllowed}</p>
  }

  return (
    <div className="flex flex-col gap-8">
      {notice !== null && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {format(messages.users.temporaryPassword, {
            email: notice.email,
            password: notice.password,
          })}
        </p>
      )}
      <CreateUserForm
        api={api}
        onCreated={({ user, temporaryPassword }) =>
          setNotice({ email: user.email, password: temporaryPassword })
        }
      />
      <UserList api={api} selfId={session.user.id} onNotice={setNotice} />
    </div>
  )
}

function UserList({
  api,
  selfId,
  onNotice,
}: {
  api: ApiClient
  selfId: string
  onNotice: (notice: Notice) => void
}) {
  const messages = useMessages()
  const users = useInfiniteQuery(usersQuery(api))

  if (users.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {messages.users.failed}
      </p>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{messages.users.title}</h2>
      <ul className="flex flex-col gap-4">
        {users.data?.pages
          .flatMap((page) => page.data)
          .map((user) => (
            <UserRow
              key={user.id}
              api={api}
              user={user}
              self={user.id === selfId}
              onNotice={onNotice}
            />
          ))}
      </ul>
      {users.hasNextPage && (
        <Button
          variant="outline"
          disabled={users.isFetchingNextPage}
          onClick={() => users.fetchNextPage()}
        >
          {messages.users.more}
        </Button>
      )}
    </section>
  )
}

function UserRow({
  api,
  user,
  self,
  onNotice,
}: {
  api: ApiClient
  user: ManagedUser
  self: boolean
  onNotice: (notice: Notice) => void
}) {
  const messages = useMessages()
  const roleNames = useRoleNames()
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: usersQuery(api).queryKey })
  const failed = (error: unknown) =>
    setFailure(error instanceof ApiError ? error.message : messages.users.failed)

  const update = useMutation({
    mutationFn: (changes: UpdateUserRequest) => updateUser(api, user.id, changes),
    onMutate: () => setFailure(null),
    onSuccess: refresh,
    onError: failed,
  })
  const reset = useMutation({
    mutationFn: () => resetUserPassword(api, user.id),
    onMutate: () => setFailure(null),
    onSuccess: ({ temporaryPassword }) => {
      onNotice({ email: user.email, password: temporaryPassword })
      return refresh()
    },
    onError: failed,
  })
  const busy = update.isPending || reset.isPending

  function toggle(role: Role, on: boolean) {
    update.mutate({ roles: on ? [...user.roles, role] : user.roles.filter((one) => one !== role) })
  }

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex flex-col">
        <span className="font-medium">
          {user.displayName}
          {self && ` (${messages.users.you})`}
        </span>
        <span className="text-sm text-muted-foreground">{user.email}</span>
        {user.disabledAt !== null && (
          <span className="text-sm text-destructive">{messages.users.disabled}</span>
        )}
        {user.mustChangePassword && (
          <span className="text-sm text-muted-foreground">{messages.users.mustChangePassword}</span>
        )}
      </div>
      {/* Their own account is not offered: disabling it or dropping their own right is refused. */}
      {!self && (
        <>
          <fieldset className="flex gap-4">
            <legend className="sr-only">{messages.users.roles}</legend>
            {ROLES.map((role) => (
              <label key={role} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={user.roles.includes(role)}
                  disabled={busy}
                  onChange={(event) => toggle(role, event.target.checked)}
                />
                {roleNames[role]}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => update.mutate({ disabled: user.disabledAt === null })}
            >
              {user.disabledAt === null ? messages.users.disable : messages.users.enable}
            </Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => reset.mutate()}>
              {messages.users.resetPassword}
            </Button>
          </div>
        </>
      )}
      {failure !== null && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </li>
  )
}

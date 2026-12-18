import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { sessionQuery } from '@/api-contract'
import { TemporaryPasswordForm } from '@/features/auth/temporary-password-form'
import { useMessages } from '@/i18n/i18n'

// Where an account with a temporary password is sent before anything else, and only such an account.
export const Route = createFileRoute('/change-password')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery(context.auth))

    if (session === null) {
      throw redirect({ to: '/sign-in' })
    }

    if (!session.user.mustChangePassword) {
      throw redirect({ to: '/' })
    }
  },
  component: ChangePasswordPage,
})

function ChangePasswordPage() {
  const messages = useMessages()
  const { auth } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return (
    <>
      <h1 className="text-2xl font-semibold">{messages.auth.temporaryPassword.title}</h1>
      <TemporaryPasswordForm
        auth={auth}
        onChanged={async () => {
          await queryClient.refetchQueries({ queryKey: sessionQuery(auth).queryKey })
          await navigate({ to: '/' })
        }}
      />
    </>
  )
}

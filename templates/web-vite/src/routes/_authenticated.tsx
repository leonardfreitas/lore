import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionQuery } from '@/api-contract'
import { useAccountLanguage } from '@/features/i18n/account-language'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery(context.auth))

    if (session === null) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }

    // lore:staff
    // A temporary password is replaced first: every other route of the API refuses the account until then.
    if (session.user.mustChangePassword) {
      throw redirect({ to: '/change-password' })
    }

    // lore:end-staff
    return { session }
  },
  component: SignedIn,
})

function SignedIn() {
  // lore:multi-language
  const { api } = Route.useRouteContext()

  useAccountLanguage(api)

  // lore:end-multi-language
  return <Outlet />
}

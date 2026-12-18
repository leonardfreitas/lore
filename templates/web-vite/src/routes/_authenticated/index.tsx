import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { profileQuery } from '@/api-contract'
import { SignOutButton } from '@/features/auth/sign-out-button'
import { ContactForm } from '@/features/profile/contact-form' // lore:contact
import { DeleteAccount } from '@/features/profile/delete-account' // lore:self-deletion
import { PasswordForm } from '@/features/profile/password-form' // lore:password
import { ProfileForm } from '@/features/profile/profile-form'
import { ManageUsersLink } from '@/features/users/manage-users-link' // lore:staff
import { useMessages } from '@/i18n/i18n'

export const Route = createFileRoute('/_authenticated/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.api)),
  component: ProfilePage,
})

function ProfilePage() {
  const messages = useMessages()
  const { api, auth } = Route.useRouteContext()
  const { data: profile } = useSuspenseQuery(profileQuery(api))

  return (
    <>
      <h1 className="text-2xl font-semibold">{messages.profile.title}</h1>
      <ProfileForm api={api} profile={profile} />
      {/* lore:contact */}
      <ContactForm api={api} auth={auth} />
      {/* lore:end-contact */}
      {/* lore:password */}
      <PasswordForm auth={auth} />
      {/* lore:end-password */}
      {/* lore:staff */}
      <ManageUsersLink auth={auth} />
      {/* lore:end-staff */}
      <SignOutButton auth={auth} />
      {/* lore:self-deletion */}
      <DeleteAccount auth={auth} />
      {/* lore:end-self-deletion */}
    </>
  )
}

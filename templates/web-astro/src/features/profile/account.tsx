import { useQuery } from '@tanstack/react-query'
import { profileQuery } from '@/api-contract'
import { SignOutButton } from '@/features/auth/sign-out-button'
import { useClients } from '@/features/clients/clients'
import { island } from '@/features/clients/island'
import { ContactForm } from '@/features/profile/contact-form' // lore:contact
import { DeleteAccount } from '@/features/profile/delete-account' // lore:self-deletion
import { PasswordForm } from '@/features/profile/password-form' // lore:password
import { ProfileForm } from '@/features/profile/profile-form'
import { ManageUsersLink } from '@/features/users/manage-users-link' // lore:staff
import { useMessages } from '@/i18n/i18n'

function AccountPart() {
  const messages = useMessages()
  const { api, auth } = useClients()
  const profile = useQuery(profileQuery(api))

  if (profile.data === undefined) {
    return profile.isError ? (
      <p role="alert" className="text-sm text-destructive">
        {messages.profile.loadFailed}
      </p>
    ) : null
  }

  return (
    <>
      <ProfileForm api={api} profile={profile.data} />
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

export const Account = island(AccountPart, { signedIn: true })

import { createFileRoute } from '@tanstack/react-router'
import { SignUpForm } from '@/features/auth/sign-up-form'
import { SocialButtons } from '@/features/auth/social-buttons' // lore:social
import { useMessages } from '@/i18n/i18n'

export const Route = createFileRoute('/sign-up')({
  component: SignUpPage,
})

function SignUpPage() {
  const messages = useMessages()
  const { auth } = Route.useRouteContext()

  return (
    <>
      <h1 className="text-2xl font-semibold">{messages.auth.signUp.title}</h1>
      {/* lore:social */}
      <SocialButtons auth={auth} returnTo={undefined} error={undefined} />
      {/* lore:end-social */}
      <SignUpForm auth={auth} />
    </>
  )
}

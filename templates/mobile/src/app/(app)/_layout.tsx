import { useQuery } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query' // lore:staff
import { Redirect, Stack, usePathname } from 'expo-router'
import { Text } from 'react-native' // lore:staff
import { SafeAreaView } from 'react-native-safe-area-context' // lore:staff
import { sessionQuery } from '@/api-contract'
import { rememberIntendedRoute } from '@/features/auth/intended-route'
import { TemporaryPasswordForm } from '@/features/auth/temporary-password-form' // lore:staff
import { useClients } from '@/features/clients/clients-context'
import { useAccountLanguage } from '@/features/i18n/account-language'
import { useMessages } from '@/i18n/i18n' // lore:staff

export default function AuthenticatedLayout() {
  const { auth } = useClients()
  const session = useQuery(sessionQuery(auth))
  const pathname = usePathname()
  const queryClient = useQueryClient() // lore:staff
  const messages = useMessages() // lore:staff

  // Pending is not signed out: after the cache is cleared, the session takes a request to arrive, and redirecting on
  // that would send whoever just signed in straight back to sign in. A failed request still redirects.
  if (session.isPending) {
    return null
  }

  if (session.data === null || session.data === undefined) {
    rememberIntendedRoute(pathname)
    return <Redirect href="/sign-in" />
  }

  // lore:staff
  // A temporary password is replaced first: every other route of the API refuses the account until then.
  if (session.data.user.mustChangePassword) {
    return (
      <SafeAreaView className="flex-1 justify-center gap-6 p-6">
        <Text className="text-2xl font-semibold text-neutral-900">
          {messages.auth.temporaryPassword.title}
        </Text>
        <TemporaryPasswordForm
          auth={auth}
          onChanged={() => queryClient.refetchQueries({ queryKey: sessionQuery(auth).queryKey })}
        />
      </SafeAreaView>
    )
  }

  // lore:end-staff
  return <SignedIn /> // lore:multi-language
  // lore:single-language
  // return <Stack screenOptions={{ headerShown: false }} />
  // lore:end-single-language
}

// lore:multi-language
// Only once signed in does the account have a language for the app to follow, or to take the app's.
function SignedIn() {
  const { api } = useClients()

  useAccountLanguage(api)

  return <Stack screenOptions={{ headerShown: false }} />
}
// lore:end-multi-language

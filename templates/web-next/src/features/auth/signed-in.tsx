'use client'

import { useQuery } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query' // lore:staff
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect } from 'react'
import { sessionQuery } from '@/api-contract'
import { TemporaryPasswordForm } from '@/features/auth/temporary-password-form' // lore:staff
import { useClients } from '@/features/clients/clients'
import { useAccountLanguage } from '@/features/i18n/account-language'
import { useLocalePath } from '@/i18n/i18n'
import { useMessages } from '@/i18n/i18n' // lore:staff

// The signed-in area runs in the browser, where the API's cookies are: the server that rendered the page never knows
// who is signed in. Nothing inside renders until the session is known, and a visitor without one is sent to sign in,
// to come back to this same address afterwards.
export function SignedIn({ children }: { children: ReactNode }) {
  const { api, auth } = useClients() // lore:multi-language
  // lore:single-language
  // const { auth } = useClients()
  // lore:end-single-language
  const router = useRouter()
  const localePath = useLocalePath()
  const session = useQuery(sessionQuery(auth))
  const queryClient = useQueryClient() // lore:staff
  const messages = useMessages() // lore:staff

  useAccountLanguage(api)

  useEffect(() => {
    if (session.data === null) {
      const redirect = `${window.location.pathname}${window.location.search}`

      router.replace(`${localePath('/sign-in')}?${new URLSearchParams({ redirect })}`)
    }
  }, [session.data, router, localePath])

  // lore:staff
  // A temporary password is replaced first: every other route of the API refuses the account until then.
  if (session.data?.user.mustChangePassword === true) {
    return (
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{messages.auth.temporaryPassword.title}</h2>
        <TemporaryPasswordForm
          auth={auth}
          onChanged={() => queryClient.refetchQueries({ queryKey: sessionQuery(auth).queryKey })}
        />
      </section>
    )
  }

  // lore:end-staff
  return session.data ? children : null
}

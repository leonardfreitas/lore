import type { Metadata } from 'next'
import { Users } from '@/features/users/users'
import { messagesOfPage } from '@/i18n/server'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/users'>): Promise<Metadata> {
  return { title: (await messagesOfPage(params)).users.title }
}

export default async function Page({ params }: PageProps<'/[locale]/users'>) {
  const messages = await messagesOfPage(params)

  return (
    <>
      <h1 className="text-2xl font-semibold">{messages.users.title}</h1>
      <Users />
    </>
  )
}

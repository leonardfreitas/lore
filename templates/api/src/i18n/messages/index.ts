import type { Locale } from '@/i18n/locales'
import { en } from '@/i18n/messages/en' // lore:en
import { es419 } from '@/i18n/messages/es-419' // lore:es-419
import { ptBR } from '@/i18n/messages/pt-BR' // lore:pt-BR

// The base language's messages are the shape every other language's must have: one missing does not compile.
export type Messages = typeof en

export const MESSAGES: Record<Locale, Messages> = {
  en, // lore:en
  'pt-BR': ptBR, // lore:pt-BR
  'es-419': es419, // lore:es-419
}

export function messagesFor(locale: Locale): Messages {
  return MESSAGES[locale]
}

// What a person can be told when something is refused, by its name among the messages.
export type ErrorText = keyof Messages['errors']

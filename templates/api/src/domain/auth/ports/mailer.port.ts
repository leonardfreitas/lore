// The text is the mail; the html is the same words laid out, for the clients that show it.
export type Mail = { to: string; subject: string; text: string; html?: string }

// Amazon SES sends it once MAIL_FROM is set, and the log until then (.lore/features/email/api/mailer.md). A project
// that sends through another provider replaces the adapter, not the callers.
export interface Mailer {
  send(mail: Mail): Promise<void>
}

export const MAILER = Symbol('Mailer')

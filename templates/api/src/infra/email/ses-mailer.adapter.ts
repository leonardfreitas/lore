import { SendEmailCommand, type SESv2Client } from '@aws-sdk/client-sesv2'
import type { Mail, Mailer } from '@/domain/auth/ports/mailer.port'

// Sends through Amazon SES (.lore/libs/ses/api/mailer.md). The SDK retries a passing failure by itself; one it gives
// up on is reported and swallowed, so the route that asked answers the same whether an address has an account or
// not.
export class SesMailer implements Mailer {
  constructor(
    private readonly client: Pick<SESv2Client, 'send'>,
    private readonly from: string,
    private readonly report: (line: string) => void,
  ) {}

  async send(mail: Mail): Promise<void> {
    try {
      await this.client.send(
        new SendEmailCommand({
          FromEmailAddress: this.from,
          Destination: { ToAddresses: [mail.to] },
          Content: {
            Simple: {
              Subject: { Data: mail.subject, Charset: 'UTF-8' },
              Body: {
                Text: { Data: mail.text, Charset: 'UTF-8' },
                ...(mail.html === undefined ? {} : { Html: { Data: mail.html, Charset: 'UTF-8' } }),
              },
            },
          },
        }),
      )
    } catch (error) {
      // The provider's answer alone: the subject and the text carry the code, which a log must never hold.
      const answer = error instanceof Error ? `${error.name}: ${error.message}` : String(error)

      this.report(`[mail] SES did not send a mail: ${answer}`)
    }
  }
}

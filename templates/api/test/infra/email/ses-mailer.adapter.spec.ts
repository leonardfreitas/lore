import type { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2'
import { describe, expect, it } from 'vitest'
import { SesMailer } from '@/infra/email/ses-mailer.adapter'

// A client that keeps the commands it is handed, or fails as SES does when it refuses one.
function client(failure?: Error) {
  const sent: SendEmailCommand[] = []
  const fake: Pick<SESv2Client, 'send'> = {
    send: (async (command: SendEmailCommand) => {
      if (failure !== undefined) {
        throw failure
      }
      sent.push(command)
      return {}
    }) as Pick<SESv2Client, 'send'>['send'],
  }

  return { fake, sent }
}

const MAIL = {
  to: 'ana@example.com',
  subject: '123456 is your sign-in code',
  text: 'Enter 123456 to sign in.',
  html: '<p>Enter <strong>123456</strong> to sign in.</p>',
}

describe('SesMailer', () => {
  it('sends the text and the html from the sender, to the one address', async () => {
    const { fake, sent } = client()

    await new SesMailer(fake, 'no-reply@example.com', () => {}).send(MAIL)

    expect(sent.map((command) => command.input)).toEqual([
      {
        FromEmailAddress: 'no-reply@example.com',
        Destination: { ToAddresses: ['ana@example.com'] },
        Content: {
          Simple: {
            Subject: { Data: MAIL.subject, Charset: 'UTF-8' },
            Body: {
              Text: { Data: MAIL.text, Charset: 'UTF-8' },
              Html: { Data: MAIL.html, Charset: 'UTF-8' },
            },
          },
        },
      },
    ])
  })

  it('sends the text alone when the mail has no html', async () => {
    const { fake, sent } = client()

    await new SesMailer(fake, 'no-reply@example.com', () => {}).send({ ...MAIL, html: undefined })

    expect(sent[0]?.input.Content?.Simple?.Body).toEqual({
      Text: { Data: MAIL.text, Charset: 'UTF-8' },
    })
  })

  it('reports a refusal with what SES answered, never the code, and does not throw', async () => {
    const refusal = Object.assign(new Error('Email address is not verified.'), {
      name: 'MessageRejected',
    })
    const { fake } = client(refusal)
    const lines: string[] = []

    await expect(
      new SesMailer(fake, 'no-reply@example.com', (line) => lines.push(line)).send(MAIL),
    ).resolves.toBeUndefined()
    expect(lines).toEqual(['[mail] SES did not send a mail: MessageRejected: Email address is not verified.'])
    expect(lines.join('')).not.toContain('123456')
  })
})

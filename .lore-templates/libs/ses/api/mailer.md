# Mailer with Amazon SES

## Rule

Send mail through Amazon SES with `SesMailer` in `src/infra/email/`, over `@aws-sdk/client-sesv2`'s
`SendEmailCommand`: the text always, the html when the mail has one, both in UTF-8.

Set `MAIL_FROM` to the sender, an address or a domain verified in SES, and `AWS_REGION` to the region it is verified
in; `env.ts` refuses one without the other. With `MAIL_FROM` unset, `LogMailer` stands in, in any environment, so
development sends nothing until someone asks it to.

Take the credentials from the AWS chain, never from a variable `env.ts` declares: the role of the machine or function
the API runs on in production, `AWS_PROFILE` or the standard `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` on a
developer's machine. Grant that identity `ses:SendEmail` and nothing more.

Leave the retries to the SDK, which retries a passing failure with a growing wait. A send it gives up on is reported
with the error's name and message, and swallowed.

## Rationale

The SDK alone is the smallest way to speak to SES: one package, one command, and a `Mail` of four fields maps onto it
directly. A role in production means no long-lived key is stored anywhere, and a key that is needed anyway still
works, since the SDK reads it from the environment by itself.

A new SES account starts in the sandbox, where it sends only to verified addresses, and leaves it on request.
Until then a mail to anyone else is refused, and the log says so.

## Applies to

`src/infra/email/ses-mailer.adapter.ts`, its registration in `codes.di.ts`, and `MAIL_FROM` and `AWS_REGION` in
`env.ts` and `.env.example`.

## Examples

```
✅  MAIL_FROM=no-reply@acme.com   AWS_REGION=us-east-1           credentials from the function's role
❌  SES_ACCESS_KEY=…   in env.ts                                 a key the AWS chain would have found itself
❌  new SESv2Client({ region: 'us-east-1' })                     the region hard-coded, not AWS_REGION
```

## Enforcement

**Tests.** `ses-mailer.adapter.spec.ts` checks the command sent, through a client of the test's own, and that a
refusal is reported without the code and without throwing; `env.spec.ts` that `MAIL_FROM` needs `AWS_REGION`.

**Review only.** That the identity holds `ses:SendEmail` alone, and that the account has left the sandbox before
launch.

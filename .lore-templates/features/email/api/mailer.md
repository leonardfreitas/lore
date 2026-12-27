# Mailer

## Rule

Send every email through the `Mailer` port in `src/domain/auth/ports/mailer.port.ts`. A use case composes the
`Mail` (`to`, `subject`, `text`, and `html`) and hands it over; nothing else in the domain knows how mail travels.

Write each mail's words once, as its `text` in the messages, and build its `html` from them with `htmlOf`, which
escapes the text and sets the code apart. A mail of its own layout gets its own html; it still carries the text.

Register one adapter in `codes.di.ts`: the provider's once the project's settings name a sender, `LogMailer`, which
writes each mail to the API's log, until then. Production does not start on `LogMailer`. How the template's provider
is set up is in the library's `mailer.md`, beside this one under `libs/`; a project that sends through another writes
a second adapter under `src/infra/email/` and registers it in its place, leaving the callers as they are.

An adapter catches a failed send, logs what the provider answered at `error`, and returns. It never logs the
subject or the text, which carry the code. The route that asked answers the same either way, so a failure says
nothing about the address.

In a test, register a `FakeMailer` and read the code from it, as `test/support/test-app.ts` does.

## Rationale

The port is the whole contract on purpose: every provider takes a sender, an address, a subject and a body, so
changing provider is one adapter and one line in the container, and the flows that depend on mail work end to end
from the first `pnpm dev`, the code in the terminal.

Building the html from the text keeps each mail one piece of writing in each language: a separate html would be a
second copy to translate, and drift from the first.

A failure that reached the client would differ between an address that has an account, which is mailed, and one
that has none, which is not; that difference is the one every code route is written to hide. The log is where the
failure is seen instead, and a log has more readers than the inbox, so the code stays out of it.

## Applies to

Every email the API sends, now and later: codes, notices, invitations, receipts.

## Examples

```
✅  await this.mailer.send({ to, subject, text, html: htmlOf(text, code) })
❌  await fetch('https://api.provider.example/send', …)          inside a use case
❌  report(`could not send ${mail.subject}`)                     the subject carries the code
```

## Enforcement

**Tests.** The suite reads every code through `FakeMailer`, so a flow that stops sending mail fails, and
`mail-html.spec.ts` proves the html escapes the text.

**Boot.** A production start on `LogMailer` fails, `test/infra/codes/stand-ins.spec.ts` shows it, so mail is never
lost to a log in silence.

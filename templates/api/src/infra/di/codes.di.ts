import { SESv2Client } from '@aws-sdk/client-sesv2' // lore:mail
import type { DependencyContainer } from 'tsyringe'
import { MAILER } from '@/domain/auth/ports/mailer.port' // lore:mail
import { ONE_TIME_CODES } from '@/domain/auth/ports/one-time-codes.port'
import { PHONE_NUMBERS } from '@/domain/auth/ports/phone-numbers.port' // lore:phone-code
import { REVIEW_SIGN_INS } from '@/domain/auth/ports/review-sign-ins.port' // lore:code-sign-in
import { TEXT_MESSAGES } from '@/domain/auth/ports/text-messages.port' // lore:sms
import { ONE_TIME_CODE_REPOSITORY } from '@/domain/auth/repositories/one-time-code.repository'
import { HmacOneTimeCodes } from '@/infra/codes/hmac-one-time-codes.adapter'
import { ENV, type Env } from '@/infra/config/env'
import { MikroOrmOneTimeCodeRepository } from '@/infra/database/mikroorm/repositories/mikroorm-one-time-code.repository'
import { LogMailer } from '@/infra/email/log-mailer.adapter' // lore:mail
import { SesMailer } from '@/infra/email/ses-mailer.adapter' // lore:mail
import { EnvReviewSignIns } from '@/infra/review/env-review-sign-ins.adapter' // lore:code-sign-in
import { LibPhoneNumbers } from '@/infra/sms/libphonenumber-phone-numbers.adapter' // lore:phone-code
import { LogTextMessages } from '@/infra/sms/log-text-messages.adapter' // lore:sms

// A stand-in for sending, which production will not start on: every code would go to a log nobody reads.
function notInProduction(env: Env, refusal: string): void {
  if (env.NODE_ENV === 'production') {
    throw new Error(refusal)
  }
}

export function registerCodes(container: DependencyContainer): void {
  const env = container.resolve<Env>(ENV)

  container.register(ONE_TIME_CODE_REPOSITORY, { useClass: MikroOrmOneTimeCodeRepository })
  container.register(ONE_TIME_CODES, { useValue: new HmacOneTimeCodes(env) })
  // lore:mail
  // Amazon SES sends once MAIL_FROM names the sender (.lore/libs/ses/api/mailer.md), its credentials from the AWS
  // chain: the machine's role, AWS_PROFILE, or the keys in the environment. Until then the log stands in, which
  // production will not start on.
  if (env.MAIL_FROM === undefined) {
    notInProduction(env, 'LogMailer cannot send mail in production: set MAIL_FROM and AWS_REGION')

    // Silent under test, where a test registers its own Mailer to read what was sent.
    container.register(MAILER, {
      useValue: new LogMailer((line) => {
        if (env.NODE_ENV !== 'test') {
          console.info(line)
        }
      }),
    })
  } else {
    container.register(MAILER, {
      useValue: new SesMailer(new SESv2Client({ region: env.AWS_REGION }), env.MAIL_FROM, console.error),
    })
  }
  // lore:end-mail
  // lore:sms
  // The log stands in for texting until the project chooses a provider (.lore/features/phone/api/text-messages.md).
  // Replace the adapter, and this refusal with it.
  notInProduction(
    env,
    'LogTextMessages cannot send texts in production: register a real one in codes.di.ts',
  )

  // Silent under test, where a test registers its own TextMessages to read what was sent.
  container.register(TEXT_MESSAGES, {
    useValue: new LogTextMessages((line) => {
      if (env.NODE_ENV !== 'test') {
        console.info(line)
      }
    }),
  })
  // lore:end-sms
  container.register(PHONE_NUMBERS, { useValue: new LibPhoneNumbers(env.SMS_COUNTRIES) }) // lore:phone-code
  // lore:code-sign-in
  container.register(REVIEW_SIGN_INS, {
    useValue: new EnvReviewSignIns(env.REVIEW_SIGN_IN, (line) => {
      if (env.NODE_ENV !== 'test') {
        console.warn(line)
      }
    }),
  })
  // lore:end-code-sign-in
}

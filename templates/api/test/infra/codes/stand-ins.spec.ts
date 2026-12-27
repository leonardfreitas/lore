import { testEnv } from '@test/support/setup'
import { container } from 'tsyringe'
import { describe, expect, it } from 'vitest'
import { MAILER } from '@/domain/auth/ports/mailer.port' // lore:mail
import { ENV } from '@/infra/config/env'
import { registerCodes } from '@/infra/di/codes.di'
import { SesMailer } from '@/infra/email/ses-mailer.adapter' // lore:mail

// What stands in for sending until the project chooses a provider, which production refuses to start on.
function registeredIn(nodeEnv: 'development' | 'production') {
  const scope = container.createChildContainer()

  scope.register(ENV, { useValue: { ...testEnv(), NODE_ENV: nodeEnv } })

  return () => registerCodes(scope)
}

describe('the stand-ins for sending', () => {
  it('serve development', () => {
    expect(registeredIn('development')).not.toThrow()
  })

  it('stop production from starting', () => {
    expect(registeredIn('production')).toThrow(/cannot send (mail|texts) in production/)
  })

  // lore:mail
  it('give way to Amazon SES once MAIL_FROM names the sender', () => {
    const scope = container.createChildContainer()

    scope.register(ENV, {
      useValue: { ...testEnv(), MAIL_FROM: 'no-reply@example.com', AWS_REGION: 'us-east-1' },
    })
    registerCodes(scope)

    expect(scope.resolve(MAILER)).toBeInstanceOf(SesMailer)
  })
  // lore:end-mail
})

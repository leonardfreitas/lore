import { testEnv } from '@test/support/setup'
import { container } from 'tsyringe'
import { describe, expect, it } from 'vitest'
import { ENV } from '@/infra/config/env'
import { registerCodes } from '@/infra/di/codes.di'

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
})

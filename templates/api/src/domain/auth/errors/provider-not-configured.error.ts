import { DomainError } from '@/domain/shared/errors/domain-error'

export class ProviderNotConfiguredError extends DomainError {
  readonly kind = 'invalid'
  override readonly code = 'provider_not_configured'
  // lore:multi-language
  override readonly text = 'providerNotConfigured'
  override readonly values: { provider: string }

  constructor(provider: string) {
    super()
    this.values = { provider }
  }
  // lore:end-multi-language
  // lore:single-language
  // constructor(provider: string) {
  //   super(format(messages.errors.providerNotConfigured, { provider }))
  // }
  // lore:end-single-language
}

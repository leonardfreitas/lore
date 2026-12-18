import { DomainError } from '@/domain/shared/errors/domain-error'

export class PasswordUnchangedError extends DomainError {
  readonly kind = 'invalid'
  override readonly code = 'password_unchanged'
  override readonly text = 'passwordUnchanged'
}

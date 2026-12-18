import { DomainError } from '@/domain/shared/errors/domain-error'

// Nobody gives a role, or changes an account, that holds more than they do; and a right taken away a moment ago is
// gone.
export class NotPermittedError extends DomainError {
  readonly kind = 'forbidden'
  override readonly code = 'not_permitted'
  override readonly text = 'notPermitted'
}

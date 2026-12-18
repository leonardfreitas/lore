import { DomainError } from '@/domain/shared/errors/domain-error'

// Whoever manages the accounts cannot disable their own or take away their own right to manage them: another one
// can, so there is always someone left who manages the rest.
export class OwnAccessError extends DomainError {
  readonly kind = 'invalid'
  override readonly code = 'own_access'
  override readonly text = 'ownAccess'
}

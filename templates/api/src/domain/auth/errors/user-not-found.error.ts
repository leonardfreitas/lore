import { DomainError } from '@/domain/shared/errors/domain-error'

export class UserNotFoundError extends DomainError {
  readonly kind = 'not_found'
  override readonly text = 'userNotFound'
}

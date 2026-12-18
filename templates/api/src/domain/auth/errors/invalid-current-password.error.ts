import { DomainError } from '@/domain/shared/errors/domain-error'

// The signed-in person typed a password that is not theirs: 422, not 401, since the session itself is fine.
export class InvalidCurrentPasswordError extends DomainError {
  readonly kind = 'invalid'
  override readonly code = 'invalid_current_password'
  override readonly text = 'invalidCurrentPassword'
}

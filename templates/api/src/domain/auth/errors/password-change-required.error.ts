import { DomainError } from '@/domain/shared/errors/domain-error'

// An account signed in with a temporary password may only replace it, read its session and sign out.
export class PasswordChangeRequiredError extends DomainError {
  readonly kind = 'forbidden'
  override readonly code = 'password_change_required'
  override readonly text = 'passwordChangeRequired'
}

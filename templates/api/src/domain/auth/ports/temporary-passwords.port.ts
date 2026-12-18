// A password the staff hand to a person once, to be replaced at their first sign-in: random, and easy to type.
export interface TemporaryPasswords {
  create(): string
}

export const TEMPORARY_PASSWORDS = Symbol('TemporaryPasswords')

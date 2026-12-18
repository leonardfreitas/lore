import { authFakes } from '@test/support/fakes/auth-fakes'
import { describe, expect, it } from 'vitest'
import { InvalidCredentialsError } from '@/domain/auth/errors/invalid-credentials.error'

const ANA = { name: 'Ana', email: 'ana@example.com', password: 'correct-horse-battery' }

describe('SignInUseCase', () => {
  it('starts a session for the right password, whatever the case of the email', async () => {
    const { withPassword, signIn, sessions } = authFakes()
    await withPassword(ANA)

    await signIn.execute({ email: 'ANA@example.com', password: ANA.password })

    expect(sessions.rows.size).toBe(2)
  })

  it('answers a wrong password and an unknown email alike, after checking a password both times', async () => {
    const { withPassword, signIn, hasher } = authFakes()
    await withPassword(ANA)

    await expect(signIn.execute({ email: ANA.email, password: 'wrong' })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    )
    await expect(
      signIn.execute({ email: 'nobody@example.com', password: ANA.password }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError)
    expect(hasher.verifications).toBe(2)
  })

  // lore:staff
  it('answers a disabled account as a wrong password, even with the right one', async () => {
    const { withPassword, signIn, users } = authFakes()
    await withPassword(ANA)

    ;(await users.findByEmail(ANA.email))?.disable(new Date())

    await expect(signIn.execute(ANA)).rejects.toBeInstanceOf(InvalidCredentialsError)
  })
  // lore:end-staff
})

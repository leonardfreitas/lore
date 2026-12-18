import { authFakes } from '@test/support/fakes/auth-fakes'
import { describe, expect, it } from 'vitest'
import { InvalidCredentialsError } from '@/domain/auth/errors/invalid-credentials.error'
import { InvalidCurrentPasswordError } from '@/domain/auth/errors/invalid-current-password.error'
import { PasswordUnchangedError } from '@/domain/auth/errors/password-unchanged.error'

const ANA = { name: 'Ana', email: 'ana@example.com', password: 'correct-horse-battery' }
const NEW = 'a-whole-new-passphrase'

async function registered() {
  const fakes = authFakes()
  await fakes.withPassword(ANA)
  const user = await fakes.users.findByEmail(ANA.email)

  if (user === null) throw new Error('no user')

  return { ...fakes, userId: user.id }
}

describe('ChangePasswordUseCase', () => {
  it('changes it, ends every session, and opens a new one for the one asking', async () => {
    const { changePassword, signIn, sessions, userId } = await registered()
    const before = [...sessions.rows.values()]

    await changePassword.execute(userId, { currentPassword: ANA.password, password: NEW })

    expect(before.every((session) => session.revokedAt !== null)).toBe(true)
    expect([...sessions.rows.values()].filter((session) => session.revokedAt === null)).toHaveLength(1)
    await expect(signIn.execute({ email: ANA.email, password: ANA.password })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    )
    await expect(signIn.execute({ email: ANA.email, password: NEW })).resolves.toBeDefined()
  })

  it('refuses a wrong current password, and a new one equal to it, changing nothing', async () => {
    const { changePassword, sessions, userId } = await registered()

    await expect(
      changePassword.execute(userId, { currentPassword: 'not-mine', password: NEW }),
    ).rejects.toBeInstanceOf(InvalidCurrentPasswordError)
    await expect(
      changePassword.execute(userId, { currentPassword: ANA.password, password: ANA.password }),
    ).rejects.toBeInstanceOf(PasswordUnchangedError)
    expect([...sessions.rows.values()].every((session) => session.revokedAt === null)).toBe(true)
  })

  // lore:staff
  it('lifts the duty to replace a temporary password once it is replaced', async () => {
    const { changePassword, users, userId } = await registered()
    const user = await users.findById(userId)

    user?.setTemporaryPassword(`hashed:${ANA.password}`)
    await changePassword.execute(userId, { currentPassword: ANA.password, password: NEW })

    expect(user?.mustChangePassword).toBe(false)
  })
  // lore:end-staff
})

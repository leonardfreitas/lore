import { authFakes, LIFETIME_MS } from '@test/support/fakes/auth-fakes'
import { describe, expect, it } from 'vitest'
import { Session } from '@/domain/auth/entities/session.entity'
import { EmailTakenError } from '@/domain/auth/errors/email-taken.error'
import { InvalidCodeError } from '@/domain/auth/errors/invalid-code.error' // lore:email
import { NotPermittedError } from '@/domain/auth/errors/not-permitted.error'
import { OwnAccessError } from '@/domain/auth/errors/own-access.error'
import { UserNotFoundError } from '@/domain/auth/errors/user-not-found.error'
import { BASE_LOCALE } from '@/i18n/locales' // lore:email

// The staff, and the accounts they manage.
async function staff() {
  const fakes = authFakes()
  const { user: admin } = await fakes.createUser.execute({
    name: 'Ana',
    email: 'ana@example.com',
    roles: ['admin'],
  })

  return { ...fakes, admin }
}

describe('CreateUserUseCase', () => {
  it('opens an account with its roles and a temporary password, which signs in and must be replaced', async () => {
    const { createUser, signIn, users } = authFakes()

    const created = await createUser.execute({
      name: 'Bia',
      email: ' Bia@Example.com',
      roles: ['member', 'member'],
    })
    const user = await users.findById(created.user.id)

    expect(created.user).toMatchObject({
      email: 'bia@example.com',
      displayName: 'Bia',
      roles: ['member'],
      mustChangePassword: true,
      disabledAt: null,
    })
    // Kept only as its hash, and the address counts as confirmed: the staff vouch for it.
    expect(user?.passwordHash).toBe(`hashed:${created.temporaryPassword}`)
    expect(user?.emailVerifiedAt).not.toBeNull()
    await expect(
      signIn.execute({ email: 'bia@example.com', password: created.temporaryPassword }),
    ).resolves.toBeDefined()
  })

  it('refuses an email that has an account, whatever its case', async () => {
    const { createUser } = await staff()

    await expect(
      createUser.execute({ name: 'Ana', email: 'ANA@example.com', roles: [] }),
    ).rejects.toBeInstanceOf(EmailTakenError)
  })
})

describe('ListUsersUseCase', () => {
  it('lists the newest first, a page at a time, with the cursor of the next page', async () => {
    const { createUser, listUsers } = await staff()
    await createUser.execute({ name: 'Bia', email: 'bia@example.com', roles: [] })
    await createUser.execute({ name: 'Caio', email: 'caio@example.com', roles: [] })

    const first = await listUsers.execute({ limit: 2 })
    const last = await listUsers.execute({ limit: 2, after: first.nextCursor ?? undefined })

    expect(first.data.map((user) => user.displayName)).toEqual(['Caio', 'Bia'])
    expect(first.nextCursor).toBe(first.data[1]?.id)
    expect(last.data.map((user) => user.displayName)).toEqual(['Ana'])
    expect(last.nextCursor).toBeNull()
  })
})

describe('UpdateUserUseCase', () => {
  it('changes the roles of another account', async () => {
    const { createUser, updateUser, admin } = await staff()
    const { user } = await createUser.execute({ name: 'Bia', email: 'bia@example.com', roles: [] })

    await expect(updateUser.execute(admin.id, user.id, { roles: ['admin'] })).resolves.toMatchObject(
      { roles: ['admin'] },
    )
  })

  it('disables an account in place of deleting it, ending its sessions, and enables it again', async () => {
    const { updateUser, withPassword, users, sessions, admin } = await staff()
    await withPassword({ name: 'Bia', email: 'bia@example.com', password: 'correct-horse-battery' })
    const bia = await users.findByEmail('bia@example.com')

    if (bia === null) throw new Error('no user')

    const disabled = await updateUser.execute(admin.id, bia.id, { disabled: true })

    expect(disabled.disabledAt).toBeInstanceOf(Date)
    expect(
      [...sessions.rows.values()]
        .filter((session) => session.userId === bia.id)
        .every((session) => session.revokedAt !== null),
    ).toBe(true)
    await expect(
      updateUser.execute(admin.id, bia.id, { disabled: false }),
    ).resolves.toMatchObject({ disabledAt: null })
  })

  it('refuses to let an admin disable themselves or lose the right to manage accounts, changing nothing', async () => {
    const { updateUser, users, admin } = await staff()

    await expect(
      updateUser.execute(admin.id, admin.id, { disabled: true }),
    ).rejects.toBeInstanceOf(OwnAccessError)
    await expect(
      updateUser.execute(admin.id, admin.id, { roles: ['member'] }),
    ).rejects.toBeInstanceOf(OwnAccessError)
    expect(await users.findById(admin.id)).toMatchObject({ roles: ['admin'], disabledAt: null })

    // What keeps the right is no loss: their own roles may still change.
    await expect(
      updateUser.execute(admin.id, admin.id, { roles: ['admin', 'member'] }),
    ).resolves.toMatchObject({ roles: ['admin', 'member'] })
  })

  it('lets another admin do it', async () => {
    const { createUser, updateUser, admin } = await staff()
    const { user: other } = await createUser.execute({
      name: 'Bia',
      email: 'bia@example.com',
      roles: ['admin'],
    })

    await expect(
      updateUser.execute(other.id, admin.id, { roles: ['member'], disabled: true }),
    ).resolves.toMatchObject({ roles: ['member'] })
  })

  it('ends, on enabling it again, any session opened while it was off', async () => {
    const { updateUser, withPassword, users, sessions, admin } = await staff()
    await withPassword({ name: 'Bia', email: 'bia@example.com', password: 'correct-horse-battery' })
    const bia = await users.findByEmail('bia@example.com')

    if (bia === null) throw new Error('no user')

    await updateUser.execute(admin.id, bia.id, { disabled: true })
    // A session opened while it was off, by whatever way a project adds later.
    await sessions.save(new Session(bia.id, 'digest', new Date(), LIFETIME_MS))
    await updateUser.execute(admin.id, bia.id, { disabled: false })

    expect(
      [...sessions.rows.values()]
        .filter((session) => session.userId === bia.id)
        .every((session) => session.revokedAt !== null),
    ).toBe(true)
  })

  it('refuses whoever lost the right to manage accounts a moment ago', async () => {
    const { createUser, updateUser, users, admin } = await staff()
    const { user } = await createUser.execute({ name: 'Bia', email: 'bia@example.com', roles: [] })

    ;(await users.findById(admin.id))?.changeRoles(['member'])

    await expect(
      updateUser.execute(admin.id, user.id, { disabled: true }),
    ).rejects.toBeInstanceOf(NotPermittedError)
  })

  it('answers an account that does not exist with not found', async () => {
    const { updateUser, admin } = await staff()

    await expect(
      updateUser.execute(admin.id, crypto.randomUUID(), { disabled: true }),
    ).rejects.toBeInstanceOf(UserNotFoundError)
  })
})

describe('ResetUserPasswordUseCase', () => {
  it('gives a new temporary password and ends every session', async () => {
    const { resetUserPassword, withPassword, signIn, users, sessions, admin } = await staff()
    await withPassword({ name: 'Bia', email: 'bia@example.com', password: 'correct-horse-battery' })
    const bia = await users.findByEmail('bia@example.com')

    if (bia === null) throw new Error('no user')

    const { temporaryPassword } = await resetUserPassword.execute(admin.id, bia.id)

    expect(bia.mustChangePassword).toBe(true)
    expect(
      [...sessions.rows.values()]
        .filter((session) => session.userId === bia.id)
        .every((session) => session.revokedAt !== null),
    ).toBe(true)
    await expect(
      signIn.execute({ email: 'bia@example.com', password: temporaryPassword }),
    ).resolves.toBeDefined()
  })

  it('answers an account that does not exist with not found', async () => {
    const { resetUserPassword } = authFakes()

    await expect(
      resetUserPassword.execute(crypto.randomUUID(), crypto.randomUUID()),
    ).rejects.toBeInstanceOf(
      UserNotFoundError,
    )
  })
})

// lore:email
describe('a disabled account and its email', () => {
  it('cannot reset its password by email: the code is answered as a wrong one', async () => {
    const { updateUser, withPassword, requestPasswordReset, resetPassword, users, mailer, admin } =
      await staff()
    await withPassword({ name: 'Bia', email: 'bia@example.com', password: 'correct-horse-battery' })
    const bia = await users.findByEmail('bia@example.com')

    if (bia === null) throw new Error('no user')

    await updateUser.execute(admin.id, bia.id, { disabled: true })
    await requestPasswordReset.execute('bia@example.com', BASE_LOCALE)

    await expect(
      resetPassword.execute({
        email: 'bia@example.com',
        code: mailer.lastCode('bia@example.com'),
        password: 'another-good-password',
      }),
    ).rejects.toBeInstanceOf(InvalidCodeError)
    expect(bia.passwordHash).toBe('hashed:correct-horse-battery')
  })
})
// lore:end-email

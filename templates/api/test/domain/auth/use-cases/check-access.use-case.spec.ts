import { authFakes, LIFETIME_MS } from '@test/support/fakes/auth-fakes'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.useRealTimers()
})

// The session behind the token signed in, as the hook reads it.
async function signedInSession() {
  const fakes = authFakes()
  await fakes.signedIn()
  const session = [...fakes.sessions.rows.values()][0]

  if (session === undefined) throw new Error('no session')

  return {
    ...fakes,
    session,
    claims: { userId: session.userId, sessionId: session.id },
    check: fakes.checkAccess,
  }
}

describe('CheckAccessUseCase', () => {
  it('lets a live session through, saying whose it is', async () => {
    const { claims, check } = await signedInSession()

    await expect(check.execute(claims)).resolves.toMatchObject(claims)
  })

  it('stops a session that signed out, at the next request', async () => {
    const { session, claims, check, signOut } = await signedInSession()

    await signOut.execute(session.userId, session.id)

    await expect(check.execute(claims)).resolves.toBeNull()
  })

  it('stops a session past its lifetime, one that no longer exists, and one of another user', async () => {
    vi.useFakeTimers()
    const { claims, check, sessions } = await signedInSession()

    await expect(check.execute({ ...claims, userId: crypto.randomUUID() })).resolves.toBeNull()

    vi.advanceTimersByTime(LIFETIME_MS)
    await expect(check.execute(claims)).resolves.toBeNull()

    sessions.rows.clear()
    await expect(check.execute(claims)).resolves.toBeNull()
  })

  // lore:staff
  it("says what the account's roles grant, and whether a temporary password must be replaced", async () => {
    const { claims, check, users } = await signedInSession()
    const user = await users.findById(claims.userId)

    user?.changeRoles(['admin', 'member'])
    user?.setTemporaryPassword('hashed:temporary')

    await expect(check.execute(claims)).resolves.toEqual({
      ...claims,
      permissions: ['users:manage'],
      mustChangePassword: true,
    })
  })

  it('stops a disabled account, even in a session opened after it was disabled', async () => {
    const { claims, check, users } = await signedInSession()

    ;(await users.findById(claims.userId))?.disable(new Date())

    await expect(check.execute(claims)).resolves.toBeNull()
  })
  // lore:end-staff
})

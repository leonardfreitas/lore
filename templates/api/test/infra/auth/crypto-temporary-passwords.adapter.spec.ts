import { describe, expect, it } from 'vitest'
import { CryptoTemporaryPasswords } from '@/infra/auth/crypto-temporary-passwords.adapter'

describe('CryptoTemporaryPasswords', () => {
  it('makes four groups of four, without the characters a person misreads, and a new one each time', () => {
    const passwords = new CryptoTemporaryPasswords()
    const made = Array.from({ length: 50 }, () => passwords.create())

    for (const password of made) {
      expect(password).toMatch(/^[a-hjkmnp-z2-9]{4}(-[a-hjkmnp-z2-9]{4}){3}$/)
    }

    expect(new Set(made).size).toBe(made.length)
  })
})

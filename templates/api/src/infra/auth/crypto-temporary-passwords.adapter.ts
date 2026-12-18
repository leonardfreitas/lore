import { randomInt } from 'node:crypto'
import type { TemporaryPasswords } from '@/domain/auth/ports/temporary-passwords.port'

// Without the letters and digits a person confuses when copying one by hand: 0, 1, i, l and o.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

// Four groups of four, about 79 random bits: `k7mq-x3vd-9hfw-p2tn`.
export class CryptoTemporaryPasswords implements TemporaryPasswords {
  create(): string {
    const groups = Array.from({ length: 4 }, () =>
      Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
    )

    return groups.join('-')
  }
}

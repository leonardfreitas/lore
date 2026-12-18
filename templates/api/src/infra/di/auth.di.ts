import type { DependencyContainer } from 'tsyringe'
import { SESSION_LIFETIME } from '@/domain/auth/entities/session.entity'
import { ACCESS_TOKENS } from '@/domain/auth/ports/access-tokens.port'
import { OPAQUE_TOKENS } from '@/domain/auth/ports/opaque-tokens.port'
import { PASSWORD_HASHER } from '@/domain/auth/ports/password-hasher.port' // lore:password
import { TEMPORARY_PASSWORDS } from '@/domain/auth/ports/temporary-passwords.port' // lore:staff
import { SESSION_REPOSITORY } from '@/domain/auth/repositories/session.repository'
import { USER_REPOSITORY } from '@/domain/auth/repositories/user.repository'
import { Argon2PasswordHasher } from '@/infra/auth/argon2-password-hasher.adapter' // lore:password
import { CryptoOpaqueTokens } from '@/infra/auth/crypto-opaque-tokens.adapter'
import { CryptoTemporaryPasswords } from '@/infra/auth/crypto-temporary-passwords.adapter' // lore:staff
import { JoseAccessTokens } from '@/infra/auth/jose-access-tokens.adapter'
import { ENV, type Env } from '@/infra/config/env'
import { MikroOrmSessionRepository } from '@/infra/database/mikroorm/repositories/mikroorm-session.repository'
import { MikroOrmUserRepository } from '@/infra/database/mikroorm/repositories/mikroorm-user.repository'

export function registerAuth(container: DependencyContainer): void {
  container.register(USER_REPOSITORY, { useClass: MikroOrmUserRepository })
  container.register(SESSION_REPOSITORY, { useClass: MikroOrmSessionRepository })
  container.register(SESSION_LIFETIME, {
    useValue: container.resolve<Env>(ENV).SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000,
  })
  // lore:password
  // One instance: the hasher keeps its decoy hash.
  container.register(PASSWORD_HASHER, { useValue: new Argon2PasswordHasher() })
  // lore:end-password
  // One instance: the signer keeps its key.
  container.register(ACCESS_TOKENS, { useValue: new JoseAccessTokens(container.resolve<Env>(ENV)) })
  container.register(OPAQUE_TOKENS, { useValue: new CryptoOpaqueTokens() })
  container.register(TEMPORARY_PASSWORDS, { useValue: new CryptoTemporaryPasswords() }) // lore:staff
}

import { FakeAccessTokens } from '@test/support/fakes/fake-access-tokens'
import { FakeMailer } from '@test/support/fakes/fake-mailer' // lore:mail
import { FakeOneTimeCodes } from '@test/support/fakes/fake-one-time-codes' // lore:codes
import { FakeOpaqueTokens } from '@test/support/fakes/fake-opaque-tokens'
import { FakePasswordHasher } from '@test/support/fakes/fake-password-hasher' // lore:password
import { FakeTextMessages } from '@test/support/fakes/fake-text-messages' // lore:sms
import { ImmediateTransactionManager } from '@test/support/fakes/immediate-transaction-manager'
import { InMemoryOneTimeCodeRepository } from '@test/support/fakes/in-memory-one-time-code.repository' // lore:codes
import { InMemoryProfileRepository } from '@test/support/fakes/in-memory-profile.repository'
import { InMemorySessionRepository } from '@test/support/fakes/in-memory-session.repository'
import { InMemoryUserRepository } from '@test/support/fakes/in-memory-user.repository'
import type { SignUpDto } from '@/domain/auth/dto/sign-up.dto' // lore:sign-up
import { User } from '@/domain/auth/entities/user.entity'
import { ChangePasswordUseCase } from '@/domain/auth/use-cases/change-password.use-case' // lore:password
import { CheckAccessUseCase } from '@/domain/auth/use-cases/check-access.use-case'
import { CreateUserUseCase } from '@/domain/auth/use-cases/create-user.use-case' // lore:staff
import { IssueCodeUseCase } from '@/domain/auth/use-cases/issue-code.use-case' // lore:codes
import { ListUsersUseCase } from '@/domain/auth/use-cases/list-users.use-case' // lore:staff
import { RefreshSessionUseCase } from '@/domain/auth/use-cases/refresh-session.use-case'
import { RequestPasswordResetUseCase } from '@/domain/auth/use-cases/request-password-reset.use-case' // lore:email
import { RequestPhoneCodeUseCase } from '@/domain/auth/use-cases/request-phone-code.use-case' // lore:phone-code
import { RequestSignInCodeUseCase } from '@/domain/auth/use-cases/request-sign-in-code.use-case' // lore:email-code
import { ResetPasswordUseCase } from '@/domain/auth/use-cases/reset-password.use-case' // lore:email
import { ResetUserPasswordUseCase } from '@/domain/auth/use-cases/reset-user-password.use-case' // lore:staff
import { SignInUseCase } from '@/domain/auth/use-cases/sign-in.use-case' // lore:password
import { SignInWithCodeUseCase } from '@/domain/auth/use-cases/sign-in-with-code.use-case' // lore:email-code
import { SignInWithPhoneCodeUseCase } from '@/domain/auth/use-cases/sign-in-with-phone-code.use-case' // lore:phone-code
import { SignOutUseCase } from '@/domain/auth/use-cases/sign-out.use-case'
import { SignUpUseCase } from '@/domain/auth/use-cases/sign-up.use-case' // lore:sign-up
import {
  type SessionTokens,
  StartSessionUseCase,
} from '@/domain/auth/use-cases/start-session.use-case'
import { UpdateUserUseCase } from '@/domain/auth/use-cases/update-user.use-case' // lore:staff
import { VerifyEmailUseCase } from '@/domain/auth/use-cases/verify-email.use-case' // lore:email
import { Profile } from '@/domain/users/entities/profile.entity'
import { CreateProfileUseCase } from '@/domain/users/use-cases/create-profile.use-case'
import { FindProfileUseCase } from '@/domain/users/use-cases/find-profile.use-case' // lore:staff
import { FindProfilesUseCase } from '@/domain/users/use-cases/find-profiles.use-case' // lore:staff
import { CryptoTemporaryPasswords } from '@/infra/auth/crypto-temporary-passwords.adapter' // lore:staff
import { EnvReviewSignIns } from '@/infra/review/env-review-sign-ins.adapter' // lore:code-sign-in
import { LibPhoneNumbers } from '@/infra/sms/libphonenumber-phone-numbers.adapter' // lore:phone-code

// The template's default, thirty days.
export const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000

// Every auth use case wired to in-memory ports, sharing one set of them as the container would.
export function authFakes() {
  const users = new InMemoryUserRepository()
  const sessions = new InMemorySessionRepository()
  const profiles = new InMemoryProfileRepository()
  const tokens = new FakeAccessTokens()
  const opaque = new FakeOpaqueTokens()
  const transactions = new ImmediateTransactionManager()
  const startSession = new StartSessionUseCase(sessions, tokens, opaque, LIFETIME_MS)
  const createProfile = new CreateProfileUseCase(profiles)
  const hasher = new FakePasswordHasher() // lore:password
  // lore:codes
  const codes = new InMemoryOneTimeCodeRepository()
  const oneTimeCodes = new FakeOneTimeCodes()
  // lore:end-codes
  const mailer = new FakeMailer() // lore:mail
  const texts = new FakeTextMessages() // lore:sms
  // lore:phone-code
  // The real reader, which needs nothing: it is the API's own rule of what a number is.
  const phones = new LibPhoneNumbers(['US', 'BR'])
  // lore:end-phone-code
  // lore:code-sign-in
  // An address a store reviewer signs in at, and the uses reported for it.
  const reviewUses: string[] = []
  const reviews = new EnvReviewSignIns(
    new Map([
      ['review@example.com', '424242'],
      ['+14155550100', '424242'],
    ]),
    (line) => reviewUses.push(line),
  )
  // lore:end-code-sign-in
  // lore:codes
  const issueCode = new IssueCodeUseCase(
    codes,
    oneTimeCodes,
    transactions,
    profiles, // lore:multi-language
    mailer, // lore:mail
    texts, // lore:sms
  )
  // lore:end-codes
  // lore:email
  const verifyEmail = new VerifyEmailUseCase(users, codes, oneTimeCodes, transactions, startSession)
  // lore:end-email

  // An account that is already in and confirmed, whatever the project's way in: what a test of sessions needs.
  async function signedIn(email = 'ana@example.com'): Promise<SessionTokens> {
    const user = new User({ email })

    user.verifyEmail(new Date())
    await users.save(user)
    await profiles.save(new Profile(user.id, Profile.nameFor(email)))

    return startSession.execute(user.id)
  }

  // lore:sign-up
  const signUp = new SignUpUseCase(
    users,
    hasher,
    transactions,
    createProfile,
    startSession,
    issueCode, // lore:email
  )

  // Signs up and, where the email must be confirmed first, confirms it: a session either way.
  async function register(request: SignUpDto): Promise<SessionTokens> {
    const started = await signUp.execute(request)

    // lore:email
    if (started === null) {
      return verifyEmail.execute({ email: request.email, code: mailer.lastCode(request.email) })
    }

    // lore:end-email
    if (started === null) {
      throw new Error('Sign-up opened no session')
    }

    return started
  }
  // lore:end-sign-up

  // lore:password
  // An account with this password, opened the project's way, and a session for it.
  async function withPassword(account: {
    name: string
    email: string
    password: string
  }): Promise<SessionTokens> {
    // lore:sign-up
    return register(account)
    // lore:end-sign-up
    // lore:staff
    const user = new User({ email: account.email })

    user.changePassword(await hasher.hash(account.password))
    user.verifyEmail(new Date())
    await users.save(user)
    await profiles.save(new Profile(user.id, account.name))

    return startSession.execute(user.id)
    // lore:end-staff
  }
  // lore:end-password

  return {
    users,
    sessions,
    profiles,
    signedIn,
    refresh: new RefreshSessionUseCase(sessions, tokens, opaque, transactions, LIFETIME_MS),
    signOut: new SignOutUseCase(sessions),
    checkAccess: new CheckAccessUseCase(
      sessions,
      users, // lore:staff
    ),
    // lore:password
    hasher,
    withPassword,
    signIn: new SignInUseCase(users, hasher, startSession),
    changePassword: new ChangePasswordUseCase(users, sessions, hasher, transactions, startSession),
    // lore:end-password
    // lore:sign-up
    signUp,
    register,
    // lore:end-sign-up
    // lore:staff
    createUser: new CreateUserUseCase(
      users,
      hasher,
      new CryptoTemporaryPasswords(),
      transactions,
      createProfile,
    ),
    listUsers: new ListUsersUseCase(users, new FindProfilesUseCase(profiles)),
    updateUser: new UpdateUserUseCase(users, sessions, transactions, new FindProfileUseCase(profiles)),
    resetUserPassword: new ResetUserPasswordUseCase(
      users,
      sessions,
      hasher,
      new CryptoTemporaryPasswords(),
      transactions,
    ),
    // lore:end-staff
    // lore:codes
    codes,
    issueCode,
    // lore:end-codes
    mailer, // lore:mail
    texts, // lore:sms
    // lore:email
    verifyEmail,
    requestPasswordReset: new RequestPasswordResetUseCase(users, issueCode),
    resetPassword: new ResetPasswordUseCase(
      users,
      codes,
      sessions,
      oneTimeCodes,
      hasher,
      transactions,
      startSession,
    ),
    // lore:end-email
    reviewUses, // lore:code-sign-in
    // lore:email-code
    requestSignInCode: new RequestSignInCodeUseCase(users, issueCode),
    signInWithCode: new SignInWithCodeUseCase(
      users,
      sessions,
      codes,
      oneTimeCodes,
      reviews,
      transactions,
      createProfile,
      startSession,
    ),
    // lore:end-email-code
    // lore:phone-code
    requestPhoneCode: new RequestPhoneCodeUseCase(
      phones,
      issueCode,
      users, // lore:multi-language
    ),
    signInWithPhoneCode: new SignInWithPhoneCodeUseCase(
      users,
      codes,
      oneTimeCodes,
      reviews,
      phones,
      transactions,
      createProfile,
      startSession,
    ),
    // lore:end-phone-code
  }
}

import { inject, injectable } from 'tsyringe'
import { InvalidPhoneError } from '@/domain/auth/errors/invalid-phone.error'
import { PHONE_NUMBERS, type PhoneNumbers } from '@/domain/auth/ports/phone-numbers.port'
import { USER_REPOSITORY, type UserRepository } from '@/domain/auth/repositories/user.repository' // lore:multi-language
import { IssueCodeUseCase } from '@/domain/auth/use-cases/issue-code.use-case'
import type { Locale } from '@/i18n/locales'

@injectable()
export class RequestPhoneCodeUseCase {
  constructor(
    @inject(PHONE_NUMBERS) private readonly phones: PhoneNumbers,
    private readonly issueCode: IssueCodeUseCase,
    @inject(USER_REPOSITORY) private readonly users: UserRepository, // lore:multi-language
  ) {}

  // Every number gets its code, with an account or not: entering it signs in, or creates the account.
  // An account's code is written in its language; anyone else's in the one they asked in. // lore:multi-language
  async execute(phone: string, locale: Locale): Promise<void> {
    const read = this.phones.read(phone)

    if ('problem' in read) {
      throw new InvalidPhoneError(read.problem)
    }

    // lore:multi-language
    const user = await this.users.findByPhone(read.e164)

    // lore:end-multi-language
    await this.issueCode.execute({ channel: 'phone', destination: read.e164 }, 'sign-in', {
      deliver: true,
      account: user?.id ?? null, // lore:multi-language
      locale,
    })
  }
}

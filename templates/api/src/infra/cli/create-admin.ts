// tsyringe reads decorator metadata as each class is loaded, so this must come before any other import.
import 'reflect-metadata'
import { MikroORM, RequestContext } from '@mikro-orm/postgresql'
import { createUserSchema } from '@/domain/auth/dto/create-user.dto'
import { EmailTakenError } from '@/domain/auth/errors/email-taken.error'
import { CreateUserUseCase } from '@/domain/auth/use-cases/create-user.use-case'
import { Profile } from '@/domain/users/entities/profile.entity'
import { loadEnv } from '@/infra/config/env'
import { createOrmConfig } from '@/infra/database/mikroorm/mikro-orm.factory'
import { createContainer } from '@/infra/di'

// `pnpm user:create-admin <email>`: the first admin of a project whose staff open the accounts, and another one
// whenever nobody who manages them can sign in. The temporary password is printed here, once, and kept nowhere in
// clear; the admin replaces it at their first sign-in.
async function main(): Promise<void> {
  const email = process.argv[2] ?? ''
  const input = createUserSchema.safeParse({ name: Profile.nameFor(email), email, roles: ['admin'] })

  if (!input.success) {
    process.stderr.write('Usage: pnpm user:create-admin <email>\n')
    process.exitCode = 1
    return
  }

  const env = loadEnv()
  // Without the queries a development config logs, so the password is the one line printed.
  const orm = await MikroORM.init({ ...createOrmConfig(env), debug: false })

  try {
    const container = createContainer({ env, orm })
    const { user, temporaryPassword } = await RequestContext.create(orm.em, () =>
      container.resolve(CreateUserUseCase).execute(input.data),
    )

    process.stdout.write(
      `${user.email} is an admin. Their temporary password, shown only now: ${temporaryPassword}\n`,
    )
  } catch (error) {
    // Refused rather than promoted: making an existing account an admin is a change of its roles, by another admin.
    if (!(error instanceof EmailTakenError)) {
      throw error
    }

    process.stderr.write(`${input.data.email} has an account already.\n`)
    process.exitCode = 1
  } finally {
    await orm.close()
  }
}

void main()

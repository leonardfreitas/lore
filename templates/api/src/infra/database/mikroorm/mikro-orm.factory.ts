import { Migrator } from '@mikro-orm/migrations'
import { defineConfig } from '@mikro-orm/postgresql'
import type { Env } from '@/infra/config/env'
import { AuthorizationSchema } from './entities/authorization.schema' // lore:mcp
import { IdentitySchema } from './entities/identity.schema' // lore:social
import { OneTimeCodeSchema } from './entities/one-time-code.schema' // lore:codes
import { ProfileSchema } from './entities/profile.schema' // lore:sign-in
import { SessionSchema } from './entities/session.schema' // lore:sign-in
import { SocialSignInSchema } from './entities/social-sign-in.schema' // lore:social
import { UserSchema } from './entities/user.schema' // lore:sign-in

export function createOrmConfig(env: Pick<Env, 'DATABASE_URL' | 'NODE_ENV'>) {
  return defineConfig({
    clientUrl: env.DATABASE_URL,
    entities: [
      // lore:sign-in
      UserSchema,
      ProfileSchema,
      SessionSchema,
      AuthorizationSchema, // lore:mcp
      OneTimeCodeSchema, // lore:codes
      IdentitySchema, // lore:social
      SocialSignInSchema, // lore:social
      // lore:end-sign-in
    ],
    // An API may start with no table, until its first entity, which MikroORM refuses unless told it is expected.
    discovery: { warnWhenNoEntities: false },
    extensions: [Migrator],
    migrations: { path: './migrations', snapshot: false },
    debug: env.NODE_ENV === 'development',
  })
}

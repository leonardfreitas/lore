// What the engine asks when an answer did not come as a flag. The CLI answers it in a terminal; a caller that passes
// every flag, as a script with --json does, is never asked.
import type { App, WebFramework } from './apps.ts'
import type { AppType } from './compose.ts'
import type { Answers } from './context.ts'
import type { SignInMethod, SocialProvider } from './features.ts'
import type { Language } from './languages.ts'

export type Asker = {
  name: () => Promise<string>
  types: () => Promise<AppType[]>
  architecture: () => Promise<Answers['architecture']>
  apps: (defaults: App[], project: string) => Promise<App[]>
  framework: (app: string, initial?: WebFramework) => Promise<WebFramework>
  multiTenant: () => Promise<boolean>
  multiLanguage: () => Promise<boolean>
  language: () => Promise<Language>
  languages: () => Promise<Language[]>
  mcp: () => Promise<boolean>
  signIn: () => Promise<SignInMethod[]>
  email: () => Promise<boolean>
  social: () => Promise<SocialProvider[]>
  // Who opens the accounts: each person, or the staff.
  accounts?: () => Promise<'self' | 'staff'>
}

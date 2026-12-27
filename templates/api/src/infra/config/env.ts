import { existsSync } from 'node:fs'
import { z } from 'zod'

// Written as a browser sends it in an Origin header: scheme, host and port, with no path or trailing slash.
const origin = z.url().transform((url) => new URL(url).origin)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535),
  DATABASE_URL: z.string().min(1),
  // lore:sign-in
  JWT_SECRET: z.string().min(32),
  // Where this API is reached from outside: the issuer of its tokens, and what decides whether cookies are Secure.
  API_URL: z.url(),
  // lore:end-sign-in
  // Every web app this API answers, comma-separated.
  // lore:mcp
  // The first is the one MCP consent opens on.
  // lore:end-mcp
  WEB_ORIGIN: z
    .string()
    .transform((value) => value.split(',').map((origin) => origin.trim()))
    .pipe(z.tuple([origin], origin)),
  // Who may name the client's address in X-Forwarded-For, which the rate limits and the logs read: nobody (false),
  // whatever reaches the API (true, only where nothing but the platform's proxy can), or the proxies' IPs or CIDRs,
  // comma-separated. Fastify refuses a hop count: a client that reaches the API directly could forge it.
  TRUST_PROXY: z
    .string()
    .default('false')
    .transform((value) =>
      value === 'false' || value === 'true'
        ? value === 'true'
        : value.split(',').map((entry) => entry.trim()),
    )
    .pipe(
      z.union([z.boolean(), z.array(z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()])).min(1)]),
    ),
  // lore:mail
  // Who the mail comes from, an address or domain verified in Amazon SES. Unset, mail goes to the log, which
  // production refuses.
  MAIL_FROM: z.email().optional(),
  // The SES region MAIL_FROM is verified in; required with it.
  AWS_REGION: z.string().min(1).optional(),
  // lore:end-mail
  // lore:phone-code
  // The countries a sign-in text may go to, as ISO 3166 codes, comma-separated. Required: a paid text to anywhere is a
  // bill an attacker runs up by asking for codes to numbers they pay for.
  SMS_COUNTRIES: z
    .string()
    .transform((value) => value.split(',').map((code) => code.trim().toUpperCase()))
    .pipe(z.array(z.string().regex(/^[A-Z]{2}$/)).min(1)),
  // lore:end-phone-code
  // lore:sign-in
  // What a worker sends to call the internal routes. Unset, every internal route answers 404.
  WORKER_TOKEN: z.string().min(32).optional(),
  // How long a session lives past its last refresh, in days. A product decision: a bank wants hours, a social app months.
  SESSION_LIFETIME_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // lore:end-sign-in
  // What the first API sends to call this one; unset, all of /api but health answers 404. // lore:basic-api
  SERVICE_TOKEN: z.string().min(32).optional(), // lore:basic-api
  // lore:code-sign-in
  // For store review only: `destination:code` pairs, comma-separated, each address signing in with its fixed code
  // after asking for one, within the usual attempts. Unset, nobody can.
  REVIEW_SIGN_IN: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((pair) => pair.trim())
        .filter((pair) => pair !== '')
        .map((pair) => {
          const at = pair.lastIndexOf(':')

          return [pair.slice(0, at).trim().toLowerCase(), pair.slice(at + 1).trim()] as const
        }),
    )
    .pipe(z.array(z.tuple([z.string().min(1), z.string().regex(/^\d{6}$/)])))
    .transform((pairs) => new Map(pairs)),
  // lore:end-code-sign-in
  // lore:social
  // Where a mobile app is sent back after signing in with a provider: its own scheme, as in app.json.
  MOBILE_APP_SCHEME: z
    .string()
    .regex(/^[a-z][a-z0-9+.-]*$/)
    .optional(),
  // lore:end-social
  // lore:google
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // lore:end-google
  // lore:apple
  APPLE_CLIENT_ID: z.string().min(1).optional(),
  APPLE_TEAM_ID: z.string().min(1).optional(),
  APPLE_KEY_ID: z.string().min(1).optional(),
  // The .p8 key's contents; on one line, with its line breaks written as \n.
  APPLE_PRIVATE_KEY: z.string().min(1).optional(),
  // The iOS app's bundle identifier, which Apple's own sheet issues the app's tokens to.
  APPLE_BUNDLE_ID: z.string().min(1).optional(),
  // lore:end-apple
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']),
})

export type Env = z.infer<typeof envSchema>

export const ENV = Symbol('Env')

// Loopback is not a public address, so a production build still runs on the machine that built it.
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]']

function exposed(url: string): boolean {
  const { protocol, hostname } = new URL(url)

  return protocol !== 'https:' && !LOOPBACK.includes(hostname)
}

// What only development may run on: a sample value from .env.example, each of which starts with `replace-`, and a
// public address without https, where a cookie cannot be Secure. Named, never printed.
function developmentOnly(env: Env): string[] {
  if (env.NODE_ENV !== 'production') {
    return []
  }

  const samples = Object.entries(env)
    .filter(([, value]) => typeof value === 'string' && value.startsWith('replace-'))
    .map(([name]) => `${name} (a sample value)`)
  const plain = [
    ...(exposed(env.API_URL) ? ['API_URL (not https)'] : []), // lore:sign-in
    ...(env.WEB_ORIGIN.some(exposed) ? ['WEB_ORIGIN (not https)'] : []),
  ]

  return [...samples, ...plain]
}

export function validate(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw)

  if (!result.success) {
    const named = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))].join(', ')
    throw new Error(`Invalid environment: ${named}`)
  }

  // lore:mail
  // SES needs the region its sender is verified in, or the first mail fails where the boot could have.
  if (result.data.MAIL_FROM !== undefined && result.data.AWS_REGION === undefined) {
    throw new Error('Invalid environment: AWS_REGION')
  }

  // lore:end-mail
  const refused = developmentOnly(result.data)

  if (refused.length > 0) {
    throw new Error(`Invalid environment for production: ${refused.join(', ')}`)
  }

  loaded = result.data
  return result.data
}

let loaded: Env | undefined

export function loadEnv(): Env {
  if (loaded !== undefined) {
    return loaded
  }

  if (process.env.NODE_ENV !== 'production' && existsSync('.env')) {
    process.loadEnvFile('.env')
  }

  return validate(process.env)
}

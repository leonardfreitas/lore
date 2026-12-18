// What every job reads from its environment: on the host, the container's .env; locally, .env through `pnpm invoke`.
export type Config = { apiUrl: string; workerToken: string }

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const apiUrl = env.API_URL
  const workerToken = env.WORKER_TOKEN
  const missing = [
    ...(apiUrl ? [] : ['API_URL']),
    ...(workerToken && workerToken.length >= 32 ? [] : ['WORKER_TOKEN']),
  ]

  if (missing.length > 0 || apiUrl === undefined || workerToken === undefined) {
    throw new Error(`Invalid environment: ${missing.join(', ')}`)
  }

  return { apiUrl: apiUrl.replace(/\/$/, ''), workerToken }
}

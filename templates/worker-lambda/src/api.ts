import type { Config } from '@/config'

// The API's internal routes, the only way this worker reaches the project's data: it holds no database credential.
// Each answers 404 without the worker's token, so a refusal reads as "not found", never as a reason.
export type InternalApi = ReturnType<typeof internalApi>

export function internalApi({ apiUrl, workerToken }: Config, fetch: typeof globalThis.fetch = globalThis.fetch) {
  async function post<T>(path: string): Promise<T> {
    const response = await fetch(`${apiUrl}/api/internal${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${workerToken}` },
    })

    if (!response.ok) {
      throw new Error(`POST /api/internal${path} answered ${response.status}`)
    }

    return (await response.json()) as T
  }

  return {
    // Deletes the sessions that ended more than thirty days ago; how many it deleted.
    pruneSessions: () => post<{ deleted: number }>('/sessions/prune'),
  }
}

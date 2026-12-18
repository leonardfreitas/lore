import { defineConfig } from 'vitest/config'

// The process and CLI layers start real processes: slower than the default timeout allows. Windows does the same work
// many times slower (cli/vitest.config.ts).
const timeout = process.platform === 'win32' ? 180_000 : 60_000

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    testTimeout: timeout,
    hookTimeout: timeout,
    pool: 'forks',
  },
})

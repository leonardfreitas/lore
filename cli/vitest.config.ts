import { defineConfig } from 'vitest/config'

// The tests start real processes and generate real projects. Windows does the same work many times slower: on
// GitHub's runner, measured on 2026-12-18, a company's tests took twenty to fifty seconds where macOS took two.
const timeout = process.platform === 'win32' ? 270_000 : 90_000

export default defineConfig({
  test: { dir: 'test', testTimeout: timeout, hookTimeout: timeout },
})

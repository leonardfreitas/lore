import { createRequire } from 'node:module'
import { defineConfig } from 'vite'

const { signingMode } = createRequire(import.meta.url)('./build/signing.cjs')

// DEVELOPER_ID_BUILD is baked in at build time: only a Developer ID build may update itself (src/main/updates.ts).
export default defineConfig({
  define: { DEVELOPER_ID_BUILD: JSON.stringify(signingMode() === 'developer-id') },
})

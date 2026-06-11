import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    // Default: unit tests only — no DB required.
    // Integration tests (tests/integration/**) are run separately via:
    //   npm run test:integration
    include: ['tests/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})

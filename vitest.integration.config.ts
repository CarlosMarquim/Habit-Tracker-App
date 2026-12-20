import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.integration.test.ts'],
    env: loadEnv('development', process.cwd(), ''),
    testTimeout: 30000,
    fileParallelism: false,
  },
})

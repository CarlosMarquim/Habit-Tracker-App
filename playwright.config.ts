import { defineConfig, devices } from '@playwright/test'
import { loadEnv } from 'vite'

// Os ajudantes dos testes (só no Node) leem o .env.local, como os testes de integração.
Object.assign(process.env, loadEnv('development', process.cwd(), ''))

const BASE_URL = 'http://localhost:5173'

export default defineConfig({
  testDir: 'e2e',
  // Cada teste cria a própria conta no banco real: um de cada vez, como os testes de integração.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  // Usa o servidor que já estiver rodando; sem nenhum, liga o `npm run dev`.
  webServer: {
    command: 'npm run dev',
    url: BASE_URL,
    reuseExistingServer: true,
  },
})

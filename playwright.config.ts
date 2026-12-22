import { defineConfig, devices } from '@playwright/test'
import { loadEnv } from 'vite'

// Os ajudantes dos testes (só no Node) leem o .env.local, como os testes de integração.
Object.assign(process.env, loadEnv('development', process.cwd(), ''))

const DEV_URL = 'http://localhost:5173'
const PREVIEW_URL = 'http://localhost:4173'

export default defineConfig({
  testDir: 'e2e',
  // Cada teste cria a própria conta no banco real: um de cada vez, como os testes de integração.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [
    // Servidor de desenvolvimento (sem service worker). Os testes @pwa ficam de fora.
    { name: 'dev', grepInvert: /@pwa/, use: { baseURL: DEV_URL } },
    // Versão publicada (build + preview), com service worker: só os testes @pwa.
    { name: 'pwa', grep: /@pwa/, use: { baseURL: PREVIEW_URL } },
  ],
  // O webServer é do arquivo todo, não de um projeto: os dois sobem juntos (cada um reaproveita o que já
  // estiver rodando). Rodar só `--project=dev` também liga o build + preview; é o preço de ter um só arquivo.
  webServer: [
    { command: 'npm run dev', url: DEV_URL, reuseExistingServer: true },
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      url: PREVIEW_URL,
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
})

import { spawnSync } from 'node:child_process'
import { loadEnv } from 'vite'

const env = loadEnv('development', process.cwd(), '')
const dbUrl = env.SUPABASE_DB_URL

if (!dbUrl) {
  console.error('Faltou SUPABASE_DB_URL no .env.local')
  process.exit(1)
}

const result = spawnSync('npx', ['supabase', 'db', 'push', '--db-url', dbUrl, '--yes'], {
  stdio: 'inherit',
  shell: true,
})
process.exit(result.status ?? 1)

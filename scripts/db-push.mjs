import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { loadEnv } from 'vite'

const env = loadEnv('development', process.cwd(), '')
const dbUrl = env.SUPABASE_DB_URL

if (!dbUrl) {
  console.error('Faltou SUPABASE_DB_URL no .env.local')
  process.exit(1)
}

// Sem shell: a URL (com a senha) vai como argumento separado, sem passar por cmd.exe/sh.
const cli = createRequire(import.meta.url).resolve('supabase/dist/supabase.js')
const result = spawnSync(process.execPath, [cli, 'db', 'push', '--db-url', dbUrl, '--yes'], {
  stdio: 'inherit',
})
process.exit(result.status ?? 1)

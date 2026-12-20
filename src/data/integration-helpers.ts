import { randomBytes, randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface TestUser {
  id: string
  email: string
  db: SupabaseClient
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } }

function env(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Faltou ${name} no .env.local`)
  return value
}

function adminClient(): SupabaseClient {
  return createClient(env('VITE_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), noSession)
}

export async function createTestUser(): Promise<TestUser> {
  const email = `teste-${randomUUID()}@example.com`
  const password = randomBytes(24).toString('base64url')

  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) throw error

  const db = createClient(
    env('VITE_SUPABASE_URL'),
    env('VITE_SUPABASE_PUBLISHABLE_KEY'),
    noSession,
  )
  const signIn = await db.auth.signInWithPassword({ email, password })
  if (signIn.error) throw signIn.error

  return { id: data.user.id, email, db }
}

export async function deleteTestUser(user: TestUser): Promise<void> {
  const { error } = await adminClient().auth.admin.deleteUser(user.id)
  if (error) throw error
}

export async function deleteTestUsers(...users: (TestUser | undefined)[]): Promise<void> {
  const present = users.filter((u): u is TestUser => u !== undefined)
  const results = await Promise.allSettled(present.map((u) => deleteTestUser(u)))
  const failed = results.flatMap((r, i) =>
    r.status === 'rejected' ? [`${present[i].id}: ${String(r.reason?.message ?? r.reason)}`] : [],
  )
  if (failed.length > 0) {
    throw new Error(`Não consegui apagar usuários de teste: ${failed.join('; ')}`)
  }
}

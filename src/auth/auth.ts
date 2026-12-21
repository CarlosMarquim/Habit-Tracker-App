import type { SupabaseClient } from '@supabase/supabase-js'

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function normalizeCode(input: string): string | null {
  const code = input.replace(/\s+/g, '')
  return /^\d{6}$/.test(code) ? code : null
}

export async function sendLoginCode(db: SupabaseClient, email: string): Promise<void> {
  const { error } = await db.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  })
  if (error) throw error
}

export async function verifyLoginCode(
  db: SupabaseClient,
  email: string,
  code: string,
): Promise<void> {
  const { error } = await db.auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) throw error
}

export async function signInWithGoogle(db: SupabaseClient): Promise<void> {
  const { error } = await db.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
}

/** Sai só deste aparelho: os outros continuam na conta, e não depende da internet. */
export async function signOut(db: SupabaseClient): Promise<void> {
  const { error } = await db.auth.signOut({ scope: 'local' })
  if (error) throw error
}

/// <reference types="vite/client" />
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { authStorageKey } from './storedSession'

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

/** Quanto esperar, sem internet, o supabase-js liberar a saída antes de sair por conta própria. */
const OFFLINE_SIGN_OUT_WAIT_MS = 1_500

/**
 * Sai só deste aparelho: os outros continuam na conta, e não depende da internet.
 *
 * O supabase-js remove a sessão daqui antes de falar com o servidor, então um erro de rede não é falha. Mas a
 * saída entra na fila atrás da renovação do token vencido, que sem internet insiste por uns 25 s. Nesse caso
 * (sem internet e a saída não responde) a sessão guardada é apagada aqui e o aviso de saída é dado pelo canal
 * que o próprio supabase-js já ouve, para a tela e o cache do aparelho se limparem como numa saída normal.
 */
export async function signOut(db: SupabaseClient): Promise<void> {
  const attempt = db.auth.signOut({ scope: 'local' })
  const timedOut = Symbol('timedOut')
  let timer: ReturnType<typeof setTimeout> | undefined
  const stuck = navigator.onLine
    ? null
    : new Promise<typeof timedOut>((resolve) => (timer = setTimeout(() => resolve(timedOut), OFFLINE_SIGN_OUT_WAIT_MS)))
  const result = await Promise.race(stuck ? [attempt, stuck] : [attempt])
  clearTimeout(timer)
  if (result === timedOut) {
    attempt.catch(() => {}) // a saída do supabase-js termina depois, sem ninguém esperando
    forgetSessionHere()
    return
  }
  const { error } = result
  if (error && !isAuthRetryableFetchError(error)) throw error
}

function forgetSessionHere(): void {
  const key = authStorageKey(import.meta.env.VITE_SUPABASE_URL)
  window.localStorage.removeItem(key)
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(key)
  channel.postMessage({ event: 'SIGNED_OUT', session: null })
  channel.close()
}

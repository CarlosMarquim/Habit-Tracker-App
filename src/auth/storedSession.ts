/// <reference types="vite/client" />
import type { Session } from '@supabase/supabase-js'

/** A chave em que o supabase-js guarda a sessão: `sb-<projeto>-auth-token`, o projeto vem do endereço. */
export function authStorageKey(url: string): string {
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
}

/**
 * A sessão que o supabase-js guardou no aparelho, mesmo com o token vencido (sem internet ele não consegue
 * renová-la). Nunca lança erro: guardado ausente, quebrado ou incompleto vira `null`.
 */
export function storedSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(authStorageKey(import.meta.env.VITE_SUPABASE_URL))
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { access_token, refresh_token, user } = value as Partial<Session>
    if (typeof access_token !== 'string' || typeof refresh_token !== 'string') return null
    if (typeof user?.id !== 'string') return null
    return value as Session
  } catch {
    return null
  }
}

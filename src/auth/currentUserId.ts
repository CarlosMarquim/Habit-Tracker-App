import { supabase } from '../data/supabase'
import { storedSession } from './storedSession'

/**
 * Quem está na conta. Sem internet, o supabase-js demora uns 25 s para desistir de renovar um token vencido
 * (e o app espera por isto para abrir): vale a sessão guardada no aparelho. Com internet, vale o que o
 * supabase-js diz, e a guardada só se ele não conseguir ler.
 */
export async function currentUserId(): Promise<string | null> {
  if (!navigator.onLine) {
    const stored = storedSession()
    if (stored) return stored.user.id
  }
  try {
    const { data, error } = await supabase.auth.getSession()
    if (!error) return data.session?.user.id ?? null
  } catch {
    // segue para a sessão guardada
  }
  return storedSession()?.user.id ?? null
}

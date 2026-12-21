import type { SupabaseClient } from '@supabase/supabase-js'
import type { QueryClient } from '@tanstack/react-query'
import { applyTheme } from '../lib/theme'
import { shouldClearCache } from './clearCache'

/**
 * Ao sair da conta ou trocar de pessoa, esvazia o cache (com as gravações que ainda esperavam a vez) e
 * esquece a cópia do tema neste aparelho, para ninguém ver nada da pessoa anterior.
 */
export function watchAccount(db: SupabaseClient, queryClient: QueryClient): void {
  let previousUserId: string | null | undefined
  db.auth.onAuthStateChange((event, session) => {
    const nextUserId = session?.user.id ?? null
    const changed = shouldClearCache(previousUserId, nextUserId, event)
    if (changed) queryClient.clear()
    // Sem ninguém na conta (sessão vencida, por exemplo), o tema guardado também já não vale.
    if (changed || nextUserId === null) applyTheme('system')
    previousUserId = nextUserId
  })
}

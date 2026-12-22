import type { SupabaseClient } from '@supabase/supabase-js'
import type { QueryClient } from '@tanstack/react-query'
import { applyTheme } from '../lib/theme'
import { forgetDeviceCache, setCacheOwner } from '../offline/persist'
import { shouldClearCache } from './clearCache'
import { storedSession } from './storedSession'

/**
 * Ao sair da conta ou trocar de pessoa, esvazia o cache (com as gravações que ainda esperavam a vez), apaga
 * a cópia dele guardada no aparelho e esquece o tema, para ninguém ver nem enviar nada da pessoa anterior.
 */
export function watchAccount(db: SupabaseClient, queryClient: QueryClient): void {
  let previousUserId: string | null | undefined
  db.auth.onAuthStateChange((event, session) => {
    // Sem internet e com o login vencido, o primeiro aviso chega sem sessão, mas a pessoa segue na conta com a
    // guardada (`useSession`). Contá-la como ninguém faria a renovação, depois, parecer uma troca de pessoa.
    const nextUserId = session?.user.id ?? (event === 'INITIAL_SESSION' ? (storedSession()?.user.id ?? null) : null)
    const changed = shouldClearCache(previousUserId, nextUserId, event)
    if (changed) {
      queryClient.clear()
      forgetDeviceCache()
      // O que o aparelho guardar daqui em diante é da pessoa nova.
      if (nextUserId !== null) setCacheOwner(nextUserId)
    }
    // Sem ninguém na conta (sessão vencida, por exemplo), o tema guardado também já não vale.
    if (changed || nextUserId === null) applyTheme('system')
    previousUserId = nextUserId
  })
}

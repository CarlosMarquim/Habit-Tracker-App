import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../data/supabase'
import { storedSession } from './storedSession'

export interface SessionState {
  session: Session | null
  loading: boolean
  /** Sem internet, seguindo com a sessão guardada no aparelho. */
  offline: boolean
  /** Não deu para ler a sessão por um motivo que não é a falta de internet. */
  failed: boolean
  /** Lê a sessão outra vez, depois de uma falha. */
  retry: () => void
}

export function useSession(): SessionState {
  // Sem internet, o supabase-js tenta renovar um token vencido por uns 25 s antes de desistir (tela vazia):
  // com uma sessão guardada, entra já e deixa a leitura seguir por trás.
  const [stored] = useState(() => (navigator.onLine ? null : storedSession()))
  const [session, setSession] = useState<Session | null>(stored)
  const [loading, setLoading] = useState(stored === null)
  const [offline, setOffline] = useState(stored !== null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (!error) {
          setSession(data.session)
        } else if (isAuthRetryableFetchError(error)) {
          // Sem internet e com o token vencido, o supabase-js não renova e devolve sem sessão: segue com a guardada.
          const stored = storedSession()
          setSession(stored)
          setOffline(stored !== null)
        } else {
          setFailed(true)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setFailed(true)
        setLoading(false)
      })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // O aviso inicial repete o que o getSession acima já tratou; offline ele chegaria vazio e apagaria a sessão guardada.
      if (event === 'INITIAL_SESSION') return
      setSession(next)
      setOffline(false)
      setFailed(false)
      setLoading(false)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [attempt])

  const retry = useCallback(() => {
    setFailed(false)
    setLoading(true)
    setAttempt((n) => n + 1)
  }, [])

  return { session, loading, offline, failed, retry }
}

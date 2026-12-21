import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { habitsQuery, profileQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { Skeleton } from '../../ui/Skeleton'
import { hasStarted } from './started'

/** A primeira resposta ainda está a caminho. Depois de uma falha, ou sem internet, não se espera mais. */
const awaiting = (query: UseQueryResult) => query.isPending && query.errorUpdateCount === 0 && query.fetchStatus !== 'paused'

/**
 * Em qualquer aba (Ajustes fica de fora), manda para o primeiro uso a conta sem hábitos e sem a marca.
 * Enquanto não sabe, não mostra nem a aba nem a barra. Se os hábitos não carregam, deixa passar: a tela
 * mostra o erro com "Tentar de novo", e as abas continuam lá.
 */
export function StartGate() {
  const habits = useQuery(habitsQuery(supabase))
  const profile = useQuery(profileQuery(supabase))

  if (awaiting(habits)) return <Waiting query={habits} />
  if (habits.data === undefined || habits.data.length > 0) return <Outlet />
  if (awaiting(profile)) return <Waiting query={profile} />
  // Sem o perfil não dá para saber da marca: o primeiro uso funciona mesmo assim.
  return profile.data && hasStarted(profile.data.id) ? <Outlet /> : <Navigate to="/comecar" replace />
}

function Waiting({ query }: { query: UseQueryResult }) {
  return (
    <main className="lm-root app-main">
      <QueryBoundary queries={[query]} skeleton={<Skeleton variant="lista" />}>{null}</QueryBoundary>
    </main>
  )
}

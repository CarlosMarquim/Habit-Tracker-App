import type { UseQueryResult } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { EmptyState } from '../ui/EmptyState'
import { failedQueries, offlineQueries, waitingQueries } from './queryState'

const SKELETON_DELAY_MS = 150

export interface QueryBoundaryProps {
  queries: UseQueryResult[]
  skeleton: ReactNode
  children: ReactNode
}

/**
 * Espera as consultas de uma tela. Só há erro quando falta o dado: falha ao atualizar em segundo plano
 * não esconde a tela. Consulta desligada (`enabled: false`) não segura a tela, então `children` pode
 * ser montado com o dado dela ainda `undefined`.
 */
export function QueryBoundary({ queries, skeleton, children }: QueryBoundaryProps): ReactNode {
  const failed = failedQueries(queries)
  if (failed.length > 0) {
    return (
      <div role="alert">
        <EmptyState
          icon="semrede"
          text="Não foi possível carregar."
          actionLabel="Tentar de novo"
          onAction={() => failed.forEach((q) => void q.refetch())}
        />
      </div>
    )
  }
  if (offlineQueries(queries).length > 0) {
    return (
      <div role="status">
        <EmptyState icon="semrede" text="Sem conexão. Isto aparece quando a internet voltar." />
      </div>
    )
  }
  if (waitingQueries(queries)) return <Delayed>{skeleton}</Delayed>
  return children
}

/** Carregamento rápido não mostra nada: um skeleton que pisca parece defeito. */
function Delayed({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), SKELETON_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])
  return visible ? children : null
}

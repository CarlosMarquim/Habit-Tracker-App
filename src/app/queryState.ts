import type { UseQueryResult } from '@tanstack/react-query'

/** Só há erro quando falta o dado: falha ao atualizar em segundo plano não conta. */
export function failedQueries(queries: UseQueryResult[]): UseQueryResult[] {
  return queries.filter((q) => q.isError && q.data === undefined)
}

/** Ainda esperando a primeira resposta. Consulta desligada (`enabled: false`) não segura. */
export function waitingQueries(queries: UseQueryResult[]): boolean {
  return queries.some((q) => q.isPending && q.isEnabled)
}

/** O que o QueryBoundary mostraria: os filhos (`ready`), o esqueleto ou o erro. */
export function queriesReady(queries: UseQueryResult[]): boolean {
  return failedQueries(queries).length === 0 && !waitingQueries(queries)
}

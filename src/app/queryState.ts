import type { UseQueryResult } from '@tanstack/react-query'

/** Só há erro quando falta o dado: falha ao atualizar em segundo plano não conta. */
export function failedQueries(queries: UseQueryResult[]): UseQueryResult[] {
  return queries.filter((q) => q.isError && q.data === undefined)
}

/** Sem internet e sem nada guardado: a consulta espera a rede voltar, então não há esqueleto a mostrar. */
export function offlineQueries(queries: UseQueryResult[]): UseQueryResult[] {
  return queries.filter((q) => q.fetchStatus === 'paused' && q.data === undefined)
}

/** Ainda esperando a primeira resposta. Consulta desligada (`enabled: false`) e consulta parada sem internet não seguram. */
export function waitingQueries(queries: UseQueryResult[]): boolean {
  return queries.some((q) => q.isPending && q.isEnabled && q.fetchStatus !== 'paused')
}

/** O que o QueryBoundary mostraria: os filhos (`ready`), e não o esqueleto, o erro ou o aviso de sem conexão. */
export function queriesReady(queries: UseQueryResult[]): boolean {
  return failedQueries(queries).length === 0 && offlineQueries(queries).length === 0 && !waitingQueries(queries)
}

import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import type { Mutation, QueryClient } from '@tanstack/react-query'
import {
  persistQueryClientSave,
  type PersistedClient,
  type Persister,
  type PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client'
import { storedSession } from '../auth/storedSession'

export const CACHE_KEY = 'app-cache'
export const OWNER_KEY = 'app-cache-owner'
export const CACHE_VERSION = '1'

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000

/** Map e Set (o índice de marcações) não passam por JSON.stringify: viram etiquetas. */
function replacer(_key: string, value: unknown): unknown {
  if (value instanceof Map) return { __type: 'Map', entries: [...value.entries()] }
  if (value instanceof Set) return { __type: 'Set', values: [...value.values()] }
  return value
}

function reviver(_key: string, value: unknown): unknown {
  if (typeof value === 'object' && value !== null) {
    const tagged = value as { __type?: string; entries?: [unknown, unknown][]; values?: unknown[] }
    if (tagged.__type === 'Map' && tagged.entries) return new Map(tagged.entries)
    if (tagged.__type === 'Set' && tagged.values) return new Set(tagged.values)
  }
  return value
}

export function serialize(client: PersistedClient): string {
  return JSON.stringify(client, replacer)
}

/** Mutações restauradas voltam pausadas: `resumePausedMutations` só envia as pausadas. */
export function deserialize(text: string): PersistedClient {
  const client = JSON.parse(text, reviver) as PersistedClient
  for (const mutation of client.clientState.mutations) mutation.state.isPaused = true
  return client
}

/** `window.localStorage` lança erro em navegadores que bloqueiam o armazenamento; sem ele, o persister não faz nada. */
export function deviceStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

const storagePersister: Persister = createSyncStoragePersister({
  storage: deviceStorage(),
  key: CACHE_KEY,
  serialize,
  deserialize,
  throttleTime: 500,
})

/**
 * O cache guardado é de quem tem a sessão guardada no aparelho. Conferido antes de restaurar, sem esperar a
 * rede: restaurado, a fila de outra pessoa poderia ser enviada (ao voltar a rede ou o foco) com a conta nova.
 */
function belongsToStoredSession(): boolean {
  const userId = storedSession()?.user.id
  if (userId === undefined) return false
  const owner = cacheOwner()
  return owner === null || owner === userId
}

export const persister: Persister = {
  ...storagePersister,
  restoreClient: () => {
    if (belongsToStoredSession()) return storagePersister.restoreClient()
    forgetDeviceCache()
    return undefined
  },
}

/** Só as ações offline ainda pendentes vão para o aparelho (`meta.offline` vem da Tarefa 3). */
export function shouldDehydrateMutation(mutation: Mutation): boolean {
  return mutation.state.status === 'pending' && typeof mutation.options.meta?.offline === 'string'
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: SEVEN_DAYS,
  buster: CACHE_VERSION,
  dehydrateOptions: { shouldDehydrateMutation },
}

export function cacheOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY)
  } catch {
    return null
  }
}

export function setCacheOwner(id: string): void {
  try {
    localStorage.setItem(OWNER_KEY, id)
  } catch {
    // sem armazenamento: o dono simplesmente não é lembrado
  }
}

export function forgetDeviceCache(): void {
  for (const key of [CACHE_KEY, OWNER_KEY]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // sem armazenamento: não havia nada para apagar
    }
  }
}

/** Grava sem esperar o `throttleTime`, que o persister do TanStack aplicaria também ao salvar à força. */
const immediatePersister: Persister = {
  ...persister,
  persistClient: (client) => {
    try {
      deviceStorage()?.setItem(CACHE_KEY, serialize(client))
    } catch {
      // armazenamento cheio ou bloqueado: fica a última gravação normal
    }
  },
}

/** Ao esconder ou fechar a página, grava o cache na hora. Devolve a função que desliga. */
export function flushOnHide(queryClient: QueryClient): () => void {
  const save = () =>
    void persistQueryClientSave({
      queryClient,
      persister: immediatePersister,
      buster: CACHE_VERSION,
      dehydrateOptions: persistOptions.dehydrateOptions,
    })
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') save()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', save)
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', save)
  }
}

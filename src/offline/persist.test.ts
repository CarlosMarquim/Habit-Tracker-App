// @vitest-environment jsdom
import type { PersistedClient } from '@tanstack/react-query-persist-client'
import { QueryClient, type Mutation } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CACHE_KEY,
  OWNER_KEY,
  cacheOwner,
  deserialize,
  deviceStorage,
  flushOnHide,
  forgetDeviceCache,
  persister,
  serialize,
  setCacheOwner,
  shouldDehydrateMutation,
} from './persist'
import { authStorageKey } from '../auth/storedSession'

function clientWith(key: unknown[], data: unknown): PersistedClient {
  return {
    timestamp: 1,
    buster: '1',
    clientState: {
      mutations: [],
      queries: [
        {
          queryKey: key,
          queryHash: JSON.stringify(key),
          state: { data, dataUpdateCount: 1, dataUpdatedAt: 1, error: null, errorUpdateCount: 0, errorUpdatedAt: 0, fetchFailureCount: 0, fetchFailureReason: null, fetchMeta: null, isInvalidated: false, status: 'success', fetchStatus: 'idle' },
        },
      ],
    },
  } as unknown as PersistedClient
}

function clientWithMutation(state: { status: string; isPaused: boolean }): PersistedClient {
  return {
    timestamp: 1,
    buster: '1',
    clientState: {
      queries: [],
      mutations: [{ mutationKey: ['x'], state: { ...state, variables: { a: 1 } }, meta: { offline: 'habit.mark' } }],
    },
  } as unknown as PersistedClient
}

function mutation(options: { status: string; meta?: Record<string, unknown> }): Mutation {
  return { state: { status: options.status }, options: { meta: options.meta } } as unknown as Mutation
}

afterEach(() => {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('persistência do cache', () => {
  it('guarda e devolve Map e Set do índice de marcações', () => {
    const done = new Map([['2026-12-21', new Set(['h1', 'h2'])]])
    const back = deserialize(serialize(clientWith(['done', '2026-12-01'], done)))
    expect(back.clientState.queries[0].state.data).toEqual(done)
  })

  it('mutação restaurada volta pausada, para ser enviada', () => {
    const back = deserialize(serialize(clientWithMutation({ status: 'pending', isPaused: false })))
    expect(back.clientState.mutations[0].state.isPaused).toBe(true)
  })

  it('só ações offline pendentes vão para o aparelho', () => {
    expect(shouldDehydrateMutation(mutation({ status: 'pending', meta: { offline: 'habit.mark' } }))).toBe(true)
    expect(shouldDehydrateMutation(mutation({ status: 'pending', meta: {} }))).toBe(false)
    expect(shouldDehydrateMutation(mutation({ status: 'pending' }))).toBe(false)
    expect(shouldDehydrateMutation(mutation({ status: 'success', meta: { offline: 'habit.mark' } }))).toBe(false)
  })

  it('esconder a página grava na hora', () => {
    vi.useFakeTimers()
    const queryClient = new QueryClient()
    queryClient.setQueryData(['habits'], [{ id: 'h1' }])
    const stop = flushOnHide(queryClient)
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(localStorage.getItem(CACHE_KEY)).toContain('h1')
    stop()
    localStorage.clear()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  })

  it('fechar a página (pagehide) também grava na hora', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['habits'], [{ id: 'h2' }])
    const stop = flushOnHide(queryClient)
    window.dispatchEvent(new Event('pagehide'))
    expect(localStorage.getItem(CACHE_KEY)).toContain('h2')
    stop()
  })

  it('sem acesso ao localStorage, não lança erro', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError')
    })
    expect(deviceStorage()).toBeUndefined()
    const queryClient = new QueryClient()
    queryClient.setQueryData(['habits'], [{ id: 'h3' }])
    const stop = flushOnHide(queryClient)
    expect(() => window.dispatchEvent(new Event('pagehide'))).not.toThrow()
    stop()
  })

  it('dono do cache: guarda, lê e esquece', () => {
    expect(cacheOwner()).toBeNull()
    setCacheOwner('u1')
    expect(cacheOwner()).toBe('u1')
    expect(localStorage.getItem(OWNER_KEY)).toBe('u1')
  })

  it('forgetDeviceCache apaga o cache e o dono, mesmo sem localStorage', () => {
    localStorage.setItem(CACHE_KEY, '{}')
    setCacheOwner('u1')
    forgetDeviceCache()
    expect(localStorage.getItem(CACHE_KEY)).toBeNull()
    expect(cacheOwner()).toBeNull()

    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(() => forgetDeviceCache()).not.toThrow()
    expect(() => setCacheOwner('u2')).not.toThrow()
    expect(cacheOwner()).toBeNull()
  })
})

describe('dono do cache ao restaurar', () => {
  const URL = 'https://abcdwxyz.supabase.co'
  const entrar = (id: string) =>
    localStorage.setItem(authStorageKey(URL), JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id } }))
  const guardar = () => localStorage.setItem(CACHE_KEY, serialize(clientWith(['profile'], { id: 'anterior' })))

  afterEach(() => {
    vi.unstubAllEnvs()
    localStorage.clear()
  })

  it('cache de outra pessoa nem é restaurado: é apagado antes de virar fila', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', URL)
    setCacheOwner('anterior')
    guardar()
    entrar('nova')
    expect(await persister.restoreClient()).toBeUndefined()
    expect(localStorage.getItem(CACHE_KEY)).toBeNull()
    expect(localStorage.getItem(OWNER_KEY)).toBeNull()
  })

  it('sem ninguém com sessão guardada, também não restaura', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', URL)
    setCacheOwner('anterior')
    guardar()
    expect(await persister.restoreClient()).toBeUndefined()
    expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  })

  it('cache da mesma pessoa, ou ainda sem dono, é restaurado', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', URL)
    entrar('u1')
    guardar()
    expect(await persister.restoreClient()).toBeDefined()
    setCacheOwner('u1')
    expect(await persister.restoreClient()).toBeDefined()
  })
})

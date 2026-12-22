import { onlineManager } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { isNetworkError, OfflineError, retryDelay, retryOffline, syncOnlineState } from './network'

it.each([
  new TypeError('Failed to fetch'),
  { message: 'TypeError: Load failed', code: '' },
  { message: 'NetworkError when attempting to fetch resource.', code: '' },
])('reconhece erro de rede %#', (e) => expect(isNetworkError(e)).toBe(true))

it('erro do banco não é de rede', () => expect(isNetworkError({ message: 'violates row-level security', code: '42501' })).toBe(false))

it('nada que não seja erro não é de rede', () => {
  expect(isNetworkError(undefined)).toBe(false)
  expect(isNetworkError('Failed to fetch')).toBe(false)
})

it('tenta de novo só erro de rede, sem limite', () => {
  expect(retryOffline(1000, new TypeError('Failed to fetch'))).toBe(true)
  expect(retryOffline(0, { message: 'violates row-level security', code: '42501' })).toBe(false)
})

it('espera dobra a cada tentativa, até 30 s', () => {
  expect([0, 1, 2, 5, 10].map(retryDelay)).toEqual([1000, 2000, 4000, 30_000, 30_000])
})

it('OfflineError explica que precisa de internet', () => {
  expect(new OfflineError().message).toBe('Sem conexão. Para salvar isto, conecte-se à internet.')
  expect(new OfflineError()).toBeInstanceOf(Error)
})

it('abrir o app sem internet já conta como sem internet (o TanStack só ouve os eventos)', () => {
  vi.stubGlobal('navigator', { onLine: false })
  syncOnlineState()
  expect(onlineManager.isOnline()).toBe(false)
  vi.stubGlobal('navigator', { onLine: true })
  syncOnlineState()
  expect(onlineManager.isOnline()).toBe(true)
  vi.unstubAllGlobals()
})

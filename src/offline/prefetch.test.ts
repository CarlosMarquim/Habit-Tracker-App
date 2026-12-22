import { onlineManager, QueryClient } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { prefetchAhead } from './prefetch'

vi.mock('../data/supabase', () => ({ supabase: {} }))

afterEach(() => {
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
})

const keys = (prefetch: { mock: { calls: unknown[][] } }) => prefetch.mock.calls.map(([options]) => (options as { queryKey: unknown }).queryKey)

it('lê adiantado a semana que vem', () => {
  const queryClient = new QueryClient()
  const prefetch = vi.spyOn(queryClient, 'prefetchQuery').mockResolvedValue()
  prefetchAhead(queryClient, '2026-12-24') // quinta
  expect(keys(prefetch)).toEqual([
    ['week', '2026-12-28'],
    ['goals', 'week', '2026-12-28'],
  ])
})

it('no domingo, a semana que vem começa no dia seguinte', () => {
  const queryClient = new QueryClient()
  const prefetch = vi.spyOn(queryClient, 'prefetchQuery').mockResolvedValue()
  prefetchAhead(queryClient, '2026-12-27')
  expect(keys(prefetch)[0]).toEqual(['week', '2026-12-28'])
})

it('sem internet não tenta ler', () => {
  const queryClient = new QueryClient()
  const prefetch = vi.spyOn(queryClient, 'prefetchQuery').mockResolvedValue()
  onlineManager.setOnline(false)
  prefetchAhead(queryClient, '2026-12-24')
  expect(prefetch).not.toHaveBeenCalled()
})

// @vitest-environment jsdom
import type { SupabaseClient } from '@supabase/supabase-js'
import { QueryClient } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import { applyTheme, storedTheme } from '../lib/theme'
import { CACHE_KEY, cacheOwner, OWNER_KEY, setCacheOwner } from '../offline/persist'
import { authStorageKey } from './storedSession'
import { watchAccount } from './watchAccount'

beforeEach(() => localStorage.clear())

function abrir() {
  let avisar!: (event: string, session: { user: { id: string } } | null) => void
  const db = { auth: { onAuthStateChange: (listener: typeof avisar) => (avisar = listener) } } as unknown as SupabaseClient
  const queryClient = new QueryClient()
  watchAccount(db, queryClient)
  const conta = (event: string, id: string | null) => avisar(event, id === null ? null : { user: { id } })
  return { queryClient, conta }
}

it('sair esvazia o cache e esquece o tema da pessoa neste aparelho', () => {
  const { queryClient, conta } = abrir()
  conta('INITIAL_SESSION', 'u1')
  applyTheme('light')
  queryClient.setQueryData(['profile'], { id: 'u1', name: 'Ana' })
  conta('TOKEN_REFRESHED', 'u1')
  expect(storedTheme()).toBe('light')
  expect(queryClient.getQueryData(['profile'])).toBeDefined()

  conta('SIGNED_OUT', null)
  expect(queryClient.getQueryData(['profile'])).toBeUndefined()
  expect(storedTheme()).toBe('system')
  expect(document.documentElement.dataset.theme).toBeUndefined()
})

it('trocar de conta direto, ou abrir com a sessão vencida, também esquece o tema', () => {
  const { conta } = abrir()
  conta('INITIAL_SESSION', 'u1')
  applyTheme('light')
  conta('SIGNED_IN', 'u2')
  expect(storedTheme()).toBe('system')

  applyTheme('dark')
  abrir().conta('INITIAL_SESSION', null)
  expect(storedTheme()).toBe('system')
})

it('sair da conta apaga o cache e a fila do aparelho', () => {
  const { conta } = abrir()
  conta('INITIAL_SESSION', 'u1')
  setCacheOwner('u1')
  localStorage.setItem(CACHE_KEY, '{"guardado":true}')
  conta('TOKEN_REFRESHED', 'u1')
  expect(localStorage.getItem(CACHE_KEY)).not.toBeNull()

  conta('SIGNED_OUT', null)
  expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  expect(localStorage.getItem(OWNER_KEY)).toBeNull()
})

it('trocar de pessoa apaga o aparelho e o passa para a nova', () => {
  const { queryClient, conta } = abrir()
  conta('INITIAL_SESSION', 'u1')
  setCacheOwner('u1')
  localStorage.setItem(CACHE_KEY, '{"guardado":true}')
  queryClient.getMutationCache().build(queryClient, { mutationKey: ['done', 'habit.mark'] })

  conta('SIGNED_IN', 'u2')
  expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  expect(cacheOwner()).toBe('u2')
  expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
})

it('abrir sem internet com o login vencido e renová-lo depois não apaga nada da mesma pessoa', () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdwxyz.supabase.co')
  localStorage.setItem(authStorageKey('https://abcdwxyz.supabase.co'), JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id: 'u1' } }))
  const { queryClient, conta } = abrir()
  setCacheOwner('u1')
  localStorage.setItem(CACHE_KEY, '{"guardado":true}')
  applyTheme('light')
  queryClient.setQueryData(['profile'], { id: 'u1', name: 'Ana' })

  conta('INITIAL_SESSION', null) // sem rede, o supabase-js não consegue renovar e avisa sem sessão
  conta('TOKEN_REFRESHED', 'u1') // a rede voltou
  expect(queryClient.getQueryData(['profile'])).toBeDefined()
  expect(localStorage.getItem(CACHE_KEY)).not.toBeNull()
  expect(storedTheme()).toBe('light')
  vi.unstubAllEnvs()
})

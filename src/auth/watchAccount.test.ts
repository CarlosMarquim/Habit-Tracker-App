// @vitest-environment jsdom
import type { SupabaseClient } from '@supabase/supabase-js'
import { QueryClient } from '@tanstack/react-query'
import { beforeEach, expect, it } from 'vitest'
import { applyTheme, storedTheme } from '../lib/theme'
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

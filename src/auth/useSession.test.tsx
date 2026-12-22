// @vitest-environment jsdom
import { AuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { renderHook, waitFor } from '@testing-library/react'
import { act } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { authStorageKey } from './storedSession'
import { useSession } from './useSession'

const URL = 'https://abcdwxyz.supabase.co'
const { getSession, onAuthStateChange } = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn((_listener: (event: string, session: Session | null) => void) => ({
    data: { subscription: { unsubscribe: vi.fn() } },
  })),
}))
vi.mock('../data/supabase', () => ({
  supabase: { auth: { getSession, onAuthStateChange } },
}))

const expiredSession = (id: string) => ({
  access_token: 'a',
  refresh_token: 'r',
  expires_at: 1,
  user: { id },
})

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', URL)
  localStorage.clear()
  getSession.mockReset()
})

it('com sessão, entra como hoje', async () => {
  const session = { user: { id: 'u1' } } as Session
  getSession.mockResolvedValue({ data: { session }, error: null })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current).toMatchObject({
    session,
    offline: false,
    failed: false,
  })
})

it('sem internet e com o token vencido, continua na conta com a sessão guardada', async () => {
  localStorage.setItem(authStorageKey(URL), JSON.stringify(expiredSession('u1')))
  getSession.mockResolvedValue({
    data: { session: null },
    error: new AuthRetryableFetchError('Failed to fetch', 0),
  })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.session?.user.id).toBe('u1')
  expect(result.current.offline).toBe(true)
  expect(result.current.failed).toBe(false)
})

it('sem sessão guardada, erro de rede leva ao login', async () => {
  getSession.mockResolvedValue({
    data: { session: null },
    error: new AuthRetryableFetchError('Failed to fetch', 0),
  })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current).toMatchObject({
    session: null,
    offline: false,
    failed: false,
  })
})

it('outro erro mostra o aviso de falha', async () => {
  getSession.mockResolvedValue({
    data: { session: null },
    error: new Error('quebrou'),
  })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current).toMatchObject({
    session: null,
    offline: false,
    failed: true,
  })
})

it('getSession que rejeita também vira falha', async () => {
  getSession.mockRejectedValue(new Error('quebrou'))
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.failed).toBe(true)
})

it('retry lê a sessão outra vez', async () => {
  getSession.mockResolvedValueOnce({
    data: { session: null },
    error: new Error('quebrou'),
  })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.failed).toBe(true))
  const session = { user: { id: 'u1' } } as Session
  getSession.mockResolvedValueOnce({ data: { session }, error: null })
  act(() => result.current.retry())
  await waitFor(() => expect(result.current.session).toBe(session))
  expect(result.current.failed).toBe(false)
})

it('o aviso inicial vazio do supabase-js não apaga a sessão guardada de quem está sem internet', async () => {
  localStorage.setItem(authStorageKey(URL), JSON.stringify(expiredSession('u1')))
  getSession.mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  const listener = onAuthStateChange.mock.calls[0][0]
  act(() => listener('INITIAL_SESSION', null))
  expect(result.current.session?.user.id).toBe('u1')
  expect(result.current.offline).toBe(true)
})

it('abrindo sem internet com sessão guardada, entra na hora, sem esperar o supabase-js desistir de renovar', async () => {
  localStorage.setItem(authStorageKey(URL), JSON.stringify(expiredSession('u1')))
  // O supabase-js tenta renovar o token vencido por uns 25 s antes de desistir: aqui ele nunca responde.
  getSession.mockReturnValue(new Promise(() => {}))
  vi.stubGlobal('navigator', { onLine: false })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.session?.user.id).toBe('u1')
  expect(result.current.offline).toBe(true)
  vi.unstubAllGlobals()
})

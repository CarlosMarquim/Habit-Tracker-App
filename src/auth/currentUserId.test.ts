// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { currentUserId } from './currentUserId'
import { authStorageKey } from './storedSession'

const URL = 'https://abcdwxyz.supabase.co'
const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }))
vi.mock('../data/supabase', () => ({ supabase: { auth: { getSession } } }))

const stored = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'guardado' } }

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', URL)
  localStorage.clear()
  localStorage.setItem(authStorageKey(URL), JSON.stringify(stored))
  vi.stubGlobal('navigator', { onLine: true })
  getSession.mockReset()
})

it('com internet, vale a sessão do supabase-js', async () => {
  getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null })
  expect(await currentUserId()).toBe('u1')
})

it('sem internet, vale a sessão guardada, sem esperar o supabase-js desistir de renovar', async () => {
  vi.stubGlobal('navigator', { onLine: false })
  getSession.mockReturnValue(new Promise(() => {}))
  expect(await currentUserId()).toBe('guardado')
})

it('com internet e erro ao ler, vale a sessão guardada', async () => {
  getSession.mockResolvedValue({ data: { session: null }, error: new Error('x') })
  expect(await currentUserId()).toBe('guardado')
})

it('sem sessão em lugar nenhum, é null', async () => {
  localStorage.clear()
  getSession.mockResolvedValue({ data: { session: null }, error: null })
  expect(await currentUserId()).toBeNull()
})

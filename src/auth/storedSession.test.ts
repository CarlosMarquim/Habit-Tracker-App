// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { authStorageKey, storedSession } from './storedSession'

const URL = 'https://abcdwxyz.supabase.co'

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', URL)
  localStorage.clear()
})
afterEach(() => vi.unstubAllEnvs())

const valid = {
  access_token: 'a',
  refresh_token: 'r',
  expires_at: 1,
  user: { id: 'u1' },
}

it('a chave guardada leva o nome do projeto', () => {
  expect(authStorageKey(URL)).toBe('sb-abcdwxyz-auth-token')
})

it('lê a sessão guardada mesmo vencida', () => {
  localStorage.setItem(authStorageKey(URL), JSON.stringify(valid))
  expect(storedSession()?.user.id).toBe('u1')
})

it('sem nada guardado devolve null', () => {
  expect(storedSession()).toBeNull()
})

it('guardado quebrado ou incompleto devolve null, sem lançar erro', () => {
  const key = authStorageKey(URL)
  localStorage.setItem(key, '{não é json')
  expect(storedSession()).toBeNull()
  localStorage.setItem(key, JSON.stringify({ ...valid, refresh_token: undefined }))
  expect(storedSession()).toBeNull()
  localStorage.setItem(key, JSON.stringify({ ...valid, user: {} }))
  expect(storedSession()).toBeNull()
  localStorage.setItem(key, 'null')
  expect(storedSession()).toBeNull()
})

it('sem endereço configurado devolve null', () => {
  vi.stubEnv('VITE_SUPABASE_URL', '')
  expect(storedSession()).toBeNull()
})

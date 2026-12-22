// @vitest-environment jsdom
import { AuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { signOut } from './auth'
import { authStorageKey } from './storedSession'

const URL = 'https://abcdwxyz.supabase.co'
const posted: unknown[] = []

class FakeChannel {
  name: string
  constructor(name: string) {
    this.name = name
  }
  postMessage(message: unknown) {
    posted.push([this.name, message])
  }
  close() {}
}

const client = (signOutFn: () => Promise<unknown>) => ({ auth: { signOut: signOutFn } }) as unknown as SupabaseClient

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('VITE_SUPABASE_URL', URL)
  vi.stubGlobal('BroadcastChannel', FakeChannel)
  localStorage.setItem(authStorageKey(URL), '{"x":1}')
  posted.length = 0
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  localStorage.clear()
})

it('erro de rede ao sair não é falha: a sessão deste aparelho já foi removida', async () => {
  await expect(
    signOut(client(async () => ({ error: new AuthRetryableFetchError('Failed to fetch', 0) }))),
  ).resolves.toBeUndefined()
})

it('outro erro ao sair continua sendo falha', async () => {
  await expect(signOut(client(async () => ({ error: new Error('quebrou') })))).rejects.toThrow('quebrou')
})

it('sem internet, com o supabase-js preso renovando um token vencido, sai na hora por conta própria', async () => {
  vi.stubGlobal('navigator', { onLine: false })
  const result = signOut(client(() => new Promise(() => {})))
  await vi.advanceTimersByTimeAsync(2_000)
  await expect(result).resolves.toBeUndefined()
  expect(localStorage.getItem(authStorageKey(URL))).toBeNull()
  expect(posted).toEqual([[authStorageKey(URL), { event: 'SIGNED_OUT', session: null }]])
})

it('com internet, espera o supabase-js, sem sair por conta própria', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  let finish: (value: unknown) => void = () => {}
  const result = signOut(client(() => new Promise((resolve) => (finish = resolve))))
  await vi.advanceTimersByTimeAsync(10_000)
  expect(localStorage.getItem(authStorageKey(URL))).not.toBeNull()
  finish({ error: null })
  await expect(result).resolves.toBeUndefined()
})

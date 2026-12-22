// @vitest-environment jsdom
import { dehydrate, focusManager, hydrate, onlineManager, QueryClientProvider, useQuery, type QueryClient } from '@tanstack/react-query'
import { persistQueryClientRestore } from '@tanstack/react-query-persist-client'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '../app/ToastProvider'
import { applyTheme } from '../lib/theme'
import { listDone } from '../data/habits'
import { createQueryClient, doneQuery, tasksQuery } from '../data/queries'
import { supabase } from '../data/supabase'
import { listTasks } from '../data/tasks'
import type { CalendarDate } from '../domain/dates'
import type { DoneIndex } from '../domain/habits'
import { useToggleHabit } from '../features/habits/useHabits'
import { feitos, habito, seedHabitos } from '../test/habitData'
import { actionKey, notifyLostAction, OFFLINE_ACTIONS, type OfflineVars } from './actions'
import { OfflineSync } from './OfflineSync'
import { authStorageKey } from '../auth/storedSession'
import { CACHE_KEY, CACHE_VERSION, cacheOwner, deserialize, persistOptions, serialize, setCacheOwner, shouldDehydrateMutation } from './persist'
import { prefetchAhead } from './prefetch'
import { restoreAndSend } from './sync'

vi.mock('../data/supabase', () => ({ supabase: {} }))
vi.mock('../data/habits', async (original) => ({
  ...(await original<typeof import('../data/habits')>()),
  listDone: vi.fn(),
}))
vi.mock('../data/tasks', async (original) => ({
  ...(await original<typeof import('../data/tasks')>()),
  listTasks: vi.fn(),
}))
vi.mock('./prefetch', () => ({ prefetchAhead: vi.fn() }))

const HOJE: CalendarDate = '2026-12-18'
const SUPABASE_URL = 'https://abcdwxyz.supabase.co'
const ler = habito('ler', 'Ler', '2026-12-10')
const MARCA: OfflineVars['habit.mark'] = { habitId: 'ler', date: HOJE, done: true }

const sent = vi.fn<(vars: unknown) => Promise<void>>()
let qc: QueryClient

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  sent.mockReset().mockResolvedValue(undefined)
  vi.spyOn(OFFLINE_ACTIONS['habit.mark'], 'mutate').mockImplementation(sent)
  vi.mocked(listDone).mockReset().mockResolvedValue(new Map())
  vi.mocked(listTasks).mockReset().mockResolvedValue([])
  vi.mocked(prefetchAhead).mockReset()
  qc = createQueryClient()
})
afterEach(() => {
  cleanup()
  act(() => onlineManager.setOnline(true))
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** O que o persister traz do aparelho ao abrir: uma marca feita sem internet, ainda na fila. */
function hydrateWithPausedMark(client: QueryClient) {
  const mutation = {
    mutationKey: actionKey('habit.mark'),
    meta: { background: false, offline: 'habit.mark' },
    scope: { id: 'done' },
    state: {
      context: undefined,
      data: undefined,
      error: null,
      failureCount: 0,
      failureReason: null,
      isPaused: true,
      status: 'pending' as const,
      variables: MARCA,
      submittedAt: Date.now(),
    },
  }
  const text = serialize({ timestamp: Date.now(), buster: '1', clientState: { queries: [], mutations: [mutation] } })
  hydrate(client, deserialize(text).clientState)
}

it('reabrindo com a fila de outra pessoa: joga fora tudo e não envia nada', async () => {
  setCacheOwner('anterior')
  localStorage.setItem(CACHE_KEY, '{"guardado":true}')
  hydrateWithPausedMark(qc)
  qc.setQueryData(['profile'], { id: 'anterior', name: 'Ana' })

  await restoreAndSend(qc, async () => 'nova')
  expect(sent).not.toHaveBeenCalled()
  expect(qc.getMutationCache().getAll()).toHaveLength(0)
  expect(qc.getQueryData(['profile'])).toBeUndefined()
  expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  expect(cacheOwner()).toBe('nova')
})

it('reabrindo sem ninguém na conta: joga fora a fila que não tem dono', async () => {
  hydrateWithPausedMark(qc)
  await restoreAndSend(qc, async () => null)
  expect(sent).not.toHaveBeenCalled()
  expect(qc.getMutationCache().getAll()).toHaveLength(0)
  expect(cacheOwner()).toBeNull()
})

it('reabrindo com internet: envia a fila antes de reler', async () => {
  setCacheOwner('u1')
  hydrateWithPausedMark(qc)
  const order: string[] = []
  sent.mockImplementation(async () => void order.push('enviou'))
  vi.spyOn(qc, 'invalidateQueries').mockImplementation(async (filters) => void order.push(filters ? 'releu a marca' : 'releu tudo'))

  await restoreAndSend(qc, async () => 'u1')
  expect(sent).toHaveBeenCalledWith(MARCA)
  expect(order).toEqual(['enviou', 'releu a marca', 'releu tudo'])
  expect(cacheOwner()).toBe('u1')
})

it('a primeira abertura depois de instalar adota a pessoa que está na conta', async () => {
  hydrateWithPausedMark(qc)
  await restoreAndSend(qc, async () => 'u1')
  expect(sent).toHaveBeenCalledOnce()
  expect(cacheOwner()).toBe('u1')
})

it('reabrindo sem internet: guarda a fila e não relê nada', async () => {
  setCacheOwner('u1')
  hydrateWithPausedMark(qc)
  const invalidate = vi.spyOn(qc, 'invalidateQueries')
  act(() => onlineManager.setOnline(false))

  await restoreAndSend(qc, async () => 'u1')
  expect(sent).not.toHaveBeenCalled()
  expect(invalidate).not.toHaveBeenCalled()
  expect(qc.getMutationCache().getAll()).toHaveLength(1)
})

it('a abertura não espera mais de 5 s pela fila', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 18, 12) })
  setCacheOwner('u1')
  hydrateWithPausedMark(qc)
  sent.mockImplementation(() => new Promise(() => {}))
  const invalidate = vi.spyOn(qc, 'invalidateQueries')
  let opened = false
  void restoreAndSend(qc, async () => 'u1').then(() => (opened = true))

  await vi.advanceTimersByTimeAsync(4_999)
  expect(sent).toHaveBeenCalledOnce()
  expect(opened).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(opened).toBe(true)
  expect(invalidate).not.toHaveBeenCalled() // a fila ainda está sendo enviada: reler agora esconderia a marca
})

it('fila que passa dos 5 s: a tela abre, e só relê quando a fila termina', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 18, 12) })
  setCacheOwner('u1')
  hydrateWithPausedMark(qc)
  let enviar!: () => void
  sent.mockImplementation(() => new Promise<void>((resolve) => (enviar = resolve)))
  const invalidate = vi.spyOn(qc, 'invalidateQueries')
  const opening = restoreAndSend(qc, async () => 'u1')
  await vi.advanceTimersByTimeAsync(5_000)
  await opening
  expect(invalidate).not.toHaveBeenCalledWith()

  enviar()
  await vi.advanceTimersByTimeAsync(0)
  expect(invalidate).toHaveBeenCalledWith()
})

it('fila de outra pessoa não é enviada nem se a rede ou o foco voltarem enquanto a conta é lida', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', SUPABASE_URL)
  localStorage.setItem(authStorageKey(SUPABASE_URL), JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id: 'nova' } }))
  setCacheOwner('anterior')
  const anterior = createQueryClient()
  hydrateWithPausedMark(anterior)
  localStorage.setItem(CACHE_KEY, serialize({ timestamp: Date.now(), buster: CACHE_VERSION, clientState: dehydrate(anterior, { shouldDehydrateMutation }) }))

  qc.mount() // como o QueryClientProvider: escuta a rede e o foco
  await persistQueryClientRestore({ queryClient: qc, ...persistOptions })
  let responder!: (id: string) => void
  const opening = restoreAndSend(qc, () => new Promise((resolve) => (responder = resolve)))
  act(() => onlineManager.setOnline(false))
  act(() => onlineManager.setOnline(true))
  act(() => focusManager.setFocused(true))
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  responder('nova')
  await opening
  expect(sent).not.toHaveBeenCalled()
  expect(qc.getMutationCache().getAll()).toHaveLength(0)
  qc.unmount()
  focusManager.setFocused(undefined)
  vi.unstubAllEnvs()
})

it('cache de outra pessoa: o tema dela também some', async () => {
  setCacheOwner('anterior')
  applyTheme('light')
  await restoreAndSend(qc, async () => 'nova')
  expect(document.documentElement.dataset.theme).toBeUndefined()
})

/** Uma tela com a marca de hoje e as tarefas, ligadas ao banco de mentira, e o `OfflineSync`. */
function Tela() {
  const toggle = useToggleHabit()
  useQuery(doneQuery(supabase, '2026-12-10'))
  useQuery(tasksQuery(supabase))
  return <button onClick={() => toggle(ler, HOJE, true)}>Marcar</button>
}

function abrir(client: QueryClient = qc) {
  for (const [key, data] of seedHabitos([ler], feitos('2026-12-10', '2026-12-17', []), HOJE)) client.setQueryData(key, data)
  client.setQueryData(['tasks'], [])
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <OfflineSync />
        <Tela />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return () => [...(client.getQueryData<DoneIndex>(['done', '2026-12-10'])?.get(HOJE) ?? [])]
}

it('a rede volta: envia e só depois relê, e a marca nunca some da tela', async () => {
  // O banco de mentira: a marca só chega lá quando é enviada.
  let noBanco = false
  let enviar!: () => void
  const order: string[] = []
  sent.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        enviar = () => {
          noBanco = true
          order.push('enviou')
          resolve()
        }
      }),
  )
  vi.mocked(listDone).mockImplementation(async () => {
    order.push('releu a marca')
    return noBanco ? new Map([[HOJE, new Set(['ler'])]]) : new Map()
  })
  vi.mocked(listTasks).mockImplementation(async () => (order.push('releu as tarefas'), []))

  act(() => onlineManager.setOnline(false))
  const doneToday = abrir()
  act(() => fireEvent.click(screen.getByRole('button', { name: 'Marcar' })))
  expect(doneToday()).toEqual(['ler'])

  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(sent).toHaveBeenCalledOnce())
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(order).toEqual([]) // nada é relido enquanto a fila não terminou
  expect(doneToday()).toEqual(['ler'])

  act(() => enviar())
  await waitFor(() => expect(order).toContain('releu as tarefas'))
  expect(order[0]).toBe('enviou')
  await waitFor(() => expect(order.filter((step) => step === 'releu a marca').length).toBeGreaterThan(0))
  expect(doneToday()).toEqual(['ler'])
})

it('ação restaurada que falha avisa uma vez', async () => {
  setCacheOwner('u1')
  hydrateWithPausedMark(qc)
  sent.mockRejectedValue({ message: 'violates row-level security', code: '42501' })
  act(() => onlineManager.setOnline(false))
  abrir()

  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Uma ação feita sem internet não pôde ser salva.'))
  expect(sent).toHaveBeenCalledOnce()
})

it('várias ações perdidas de uma vez: um aviso só, no plural', async () => {
  abrir()
  act(() => {
    notifyLostAction()
    notifyLostAction()
    notifyLostAction()
  })
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('status')).toHaveTextContent('3 ações feitas sem internet não puderam ser salvas.')
})

it('depois de fechar e abrir de novo, o aviso não para de escutar', async () => {
  abrir()
  cleanup()
  abrir(createQueryClient())
  act(() => notifyLostAction())
  expect(screen.getByRole('status')).toHaveTextContent('Uma ação feita sem internet não pôde ser salva.')
})

it('lê adiantado a semana que vem ao abrir e de novo quando o dia muda', async () => {
  abrir()
  expect(prefetchAhead).toHaveBeenCalledExactlyOnceWith(qc, HOJE)

  vi.setSystemTime(new Date(2026, 11, 19, 8))
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(prefetchAhead).toHaveBeenLastCalledWith(qc, '2026-12-19')
  expect(prefetchAhead).toHaveBeenCalledTimes(2)
})

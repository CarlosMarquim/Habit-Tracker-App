// @vitest-environment jsdom
import { dehydrate, hydrate, onlineManager, type QueryClient } from '@tanstack/react-query'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ensureWeekCopy, listBaseBlocks, updateWeekBlock } from '../data/agenda'
import { setHabitDone } from '../data/habits'
import { createQueryClient } from '../data/queries'
import { saveTask, updateTask } from '../data/tasks'
import type { CalendarDate } from '../domain/dates'
import type { DoneIndex } from '../domain/habits'
import type { Task } from '../domain/tasks'
import { useToggleHabit } from '../features/habits/useHabits'
import { useTaskActions } from '../features/tasks/useTasks'
import { feitos, habito, seedHabitos } from '../test/habitData'
import { renderApp } from '../test/render'
import { OFFLINE_ACTIONS, onLostAction, registerOfflineActions } from './actions'
import { deserialize, serialize, shouldDehydrateMutation } from './persist'

vi.mock('../data/supabase', () => ({ supabase: {} }))
vi.mock('../data/habits', async (original) => ({
  ...(await original<typeof import('../data/habits')>()),
  setHabitDone: vi.fn(),
}))
vi.mock('../data/tasks', async (original) => ({
  ...(await original<typeof import('../data/tasks')>()),
  saveTask: vi.fn(),
  updateTask: vi.fn(),
}))
vi.mock('../data/agenda', async (original) => ({
  ...(await original<typeof import('../data/agenda')>()),
  ensureWeekCopy: vi.fn(),
  listBaseBlocks: vi.fn(),
  updateWeekBlock: vi.fn(),
}))

const HOJE: CalendarDate = '2026-12-18'
const ler = habito('ler', 'Ler', '2026-12-10')
const FALHA = 'Não deu para salvar. Tente de novo.'

const sent = vi.fn<(vars: unknown) => Promise<void>>()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  sent.mockReset().mockResolvedValue(undefined)
  vi.spyOn(OFFLINE_ACTIONS['habit.mark'], 'mutate').mockImplementation(sent)
})
afterEach(() => {
  cleanup() // antes de voltar a rede: o client da tela não deve enviar o que ficou na fila
  act(() => onlineManager.setOnline(true))
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function Habito() {
  const toggle = useToggleHabit()
  return (
    <>
      <button onClick={() => toggle(ler, HOJE, true)}>Marcar</button>
      <button onClick={() => toggle(ler, HOJE, false)}>Desmarcar</button>
    </>
  )
}

function abrirHabito() {
  const tela = renderApp(<Habito />, { seed: seedHabitos([ler], feitos('2026-12-10', '2026-12-17', []), HOJE) })
  const doneIn = (date: CalendarDate) => [...(tela.queryClient.getQueryData<DoneIndex>(['done', '2026-12-10'])?.get(date) ?? [])]
  return { ...tela, doneIn }
}
const tocar = (name: string) => act(() => fireEvent.click(screen.getByRole('button', { name })))
const marcas = () => sent.mock.calls.map(([vars]) => (vars as { done: boolean }).done)

it('sem internet, a marca aparece na hora e só é enviada quando a rede volta', async () => {
  act(() => onlineManager.setOnline(false))
  const { doneIn } = abrirHabito()
  await tocar('Marcar')
  expect(doneIn(HOJE)).toContain('ler')
  expect(sent).not.toHaveBeenCalled()

  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.objectContaining({ habitId: 'ler', date: HOJE, done: true })))
  expect(doneIn(HOJE)).toContain('ler')
})

it('marcar e desmarcar três vezes sem rede envia na ordem e termina no último toque', async () => {
  act(() => onlineManager.setOnline(false))
  const { doneIn } = abrirHabito()
  await tocar('Marcar')
  await tocar('Desmarcar')
  await tocar('Marcar')
  expect(doneIn(HOJE)).toEqual(['ler'])

  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(marcas()).toEqual([true, false, true]))
  expect(doneIn(HOJE)).toEqual(['ler'])
})

it('erro de rede é tentado de novo e não desfaz', async () => {
  sent.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  const { doneIn } = abrirHabito()
  await tocar('Marcar')
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1))
  expect(doneIn(HOJE)).toContain('ler')
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(2), { timeout: 3000 }) // a 1ª espera é de 1 s
  expect(doneIn(HOJE)).toContain('ler')
  expect(screen.queryByRole('status')).toBeNull()
})

it('erro do banco desfaz e avisa', async () => {
  const lost = vi.fn()
  const stop = onLostAction(lost)
  sent.mockRejectedValueOnce({ message: 'violates row-level security', code: '42501' })
  const { doneIn } = abrirHabito()
  await tocar('Marcar')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(FALHA))
  expect(doneIn(HOJE)).toEqual([])
  expect(sent).toHaveBeenCalledTimes(1)
  expect(lost).not.toHaveBeenCalled() // feita na hora: vale o aviso do useOptimistic
  stop()
})

/** Fecha o app e abre de novo: o persister guarda as ações pendentes como texto e as restaura num client novo. */
function reabrir(from: QueryClient): QueryClient {
  const text = serialize({ timestamp: Date.now(), buster: '1', clientState: dehydrate(from, { shouldDehydrateMutation }) })
  cleanup()
  const client = createQueryClient()
  hydrate(client, deserialize(text).clientState)
  return client
}

it('ação guardada no aparelho é enviada depois de reabrir', async () => {
  act(() => onlineManager.setOnline(false))
  const { queryClient } = abrirHabito()
  await tocar('Marcar')
  const client2 = reabrir(queryClient)
  expect(client2.getMutationCache().getAll()).toHaveLength(1)

  act(() => onlineManager.setOnline(true))
  const invalidate = vi.spyOn(client2, 'invalidateQueries')
  await client2.resumePausedMutations()
  expect(sent).toHaveBeenCalledOnce()
  expect(sent).toHaveBeenCalledWith(expect.objectContaining({ habitId: 'ler', date: HOJE, done: true }))
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['done'] }) // `onSettled` das opções padrão
})

it('o aparelho guarda só os dados da ação, não o estado da fila na tela', async () => {
  act(() => onlineManager.setOnline(false))
  const { queryClient } = abrirHabito()
  await tocar('Marcar')
  const text = serialize({ timestamp: 0, buster: '1', clientState: dehydrate(queryClient, { shouldDehydrateMutation }) })
  expect(text).toContain('"offline":"habit.mark"')
  expect(text).not.toContain('baseline')
})

it('ação restaurada que o banco recusa avisa que se perdeu', async () => {
  act(() => onlineManager.setOnline(false))
  const { queryClient } = abrirHabito()
  await tocar('Marcar')
  const client2 = reabrir(queryClient)
  const lost = vi.fn()
  const stop = onLostAction(lost)
  sent.mockReset().mockRejectedValue({ message: 'violates row-level security', code: '42501' })
  act(() => onlineManager.setOnline(true))
  await act(() => client2.resumePausedMutations())
  expect(lost).toHaveBeenCalledOnce()
  stop()
})

it('cada ação vai para a gravação certa do banco', async () => {
  vi.restoreAllMocks()
  const client = createQueryClient()
  registerOfflineActions(client) // chamar de novo não muda nada
  vi.mocked(setHabitDone).mockResolvedValue()
  vi.mocked(saveTask).mockResolvedValue()
  vi.mocked(updateTask).mockResolvedValue()
  const task: Task = { id: 't1', title: 'Ler', due: null, createdAt: '2026-12-18T12:00:00Z', completedOn: null }

  await OFFLINE_ACTIONS['habit.mark'].mutate({ habitId: 'ler', date: HOJE, done: true })
  await OFFLINE_ACTIONS['task.add'].mutate(task)
  await OFFLINE_ACTIONS['task.complete'].mutate({ id: 't1', completedOn: HOJE })
  expect(vi.mocked(setHabitDone).mock.calls[0].slice(1)).toEqual(['ler', HOJE, true])
  expect(vi.mocked(saveTask).mock.calls[0][1]).toEqual(task)
  expect(vi.mocked(updateTask).mock.calls[0].slice(1)).toEqual(['t1', { completedOn: HOJE }])
})

it('bloco marcado sem rede numa semana sem cópia: a cópia vem antes da marca', async () => {
  const order: string[] = []
  const base = [{ id: 'b1', weekday: 1, start: '07:00', end: '08:00', typeId: 'treino', title: null }]
  vi.mocked(listBaseBlocks).mockImplementation(async () => (order.push('rotina'), base as never))
  vi.mocked(ensureWeekCopy).mockImplementation(async () => void order.push('cópia'))
  vi.mocked(updateWeekBlock).mockImplementation(async () => void order.push('marca'))

  await OFFLINE_ACTIONS['week.mark'].mutate({ start: '2026-12-14', base: [], id: 'x', patch: { done: true, actualMinutes: 60 } })
  expect(order).toEqual(['rotina', 'cópia', 'marca'])
  expect(vi.mocked(ensureWeekCopy).mock.calls[0].slice(1)).toEqual(['2026-12-14', base]) // a rotina do banco, não a da tela
  expect(vi.mocked(updateWeekBlock).mock.calls[0].slice(1)).toEqual(['x', { done: true, actualMinutes: 60 }])
})

function Tarefas({ task }: { task: Task }) {
  const { add, complete } = useTaskActions()
  return (
    <>
      <button onClick={() => void add(task)}>Anotar</button>
      <button onClick={() => complete(task)}>Concluir</button>
    </>
  )
}

it('anotar e concluir tarefa sem rede: aparece na hora e vai na ordem quando a rede volta', async () => {
  act(() => onlineManager.setOnline(false))
  const added = vi.spyOn(OFFLINE_ACTIONS['task.add'], 'mutate').mockResolvedValue()
  const completed = vi.spyOn(OFFLINE_ACTIONS['task.complete'], 'mutate').mockResolvedValue()
  const task: Task = { id: 't1', title: 'Ler', due: null, createdAt: '2026-12-18T12:00:00Z', completedOn: null }
  const { queryClient } = renderApp(<Tarefas task={task} />, { seed: [[['tasks'], []]] })
  await tocar('Anotar')
  await tocar('Concluir')
  expect(queryClient.getQueryData(['tasks'])).toEqual([{ ...task, completedOn: HOJE }])
  expect(added).not.toHaveBeenCalled()

  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(completed).toHaveBeenCalledWith({ id: 't1', completedOn: HOJE }))
  expect(added).toHaveBeenCalledWith(task)
  expect(added.mock.invocationCallOrder[0]).toBeLessThan(completed.mock.invocationCallOrder[0])
})

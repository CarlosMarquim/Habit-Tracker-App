import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { tasksQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { deleteTask, TaskGoneError, updateTask, type TaskPatch } from '../../data/tasks'
import type { CalendarDate } from '../../domain/dates'
import type { Task } from '../../domain/tasks'
import { OFFLINE_ACTIONS } from '../../offline/actions'

/** Todas as gravações de tarefa usam o mesmo escopo, o das ações offline: saem em ordem e se desfazem juntas. */
const { scope: SCOPE, keys: KEYS } = OFFLINE_ACTIONS['task.add']

export interface TaskActions {
  /** Anotar a mesma tarefa de novo (mesmo id) não cria outra. A promessa falha se o banco recusar. */
  add(task: Task): Promise<void>
  /** Grava só os campos de `patch`. A promessa falha se o banco recusar. */
  update(id: string, patch: TaskPatch): Promise<void>
  /** Conclui e mostra o aviso com Desfazer. */
  complete(task: Task): void
  reopen(task: Task): void
  remove(task: Task): Promise<void>
}

export function useTaskActions(): TaskActions {
  const today = useToday()
  const toast = useToast()

  // Anotar, concluir e reabrir são ações offline: sem internet, esperam na fila (escopo `tasks`, o mesmo daqui).
  const create = useOptimistic({
    action: 'task.add',
    apply: (queryClient, task) =>
      queryClient.setQueryData<Task[]>(['tasks'], (list) => (list?.some((t) => t.id === task.id) ? list : list && [...list, task])),
  })

  const completion = useOptimistic({
    action: 'task.complete',
    apply: (queryClient, { id, completedOn }) =>
      queryClient.setQueryData<Task[]>(['tasks'], (list) => list?.map((t) => (t.id === id ? { ...t, completedOn } : t))),
    explained: (error) => error instanceof TaskGoneError,
  })

  const change = useOptimistic<{ id: string; patch: TaskPatch }>({
    scope: SCOPE,
    mutate: ({ id, patch }) => updateTask(supabase, id, patch),
    apply: (queryClient, { id, patch }) =>
      queryClient.setQueryData<Task[]>(['tasks'], (list) => list?.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    keys: KEYS,
    explained: (error) => error instanceof TaskGoneError,
  })

  /** A tarefa foi apagada em outro aparelho: o aviso explica, e a lista se corrige ao reler. */
  async function explainGone(saving: Promise<void>) {
    try {
      await saving
    } catch (error) {
      if (error instanceof TaskGoneError) toast.show({ message: error.message, icon: 'fechar' })
      throw error
    }
  }
  const write = (id: string, patch: TaskPatch) => explainGone(change.runAsync({ id, patch }))
  const setCompleted = (id: string, completedOn: CalendarDate | null) =>
    void explainGone(completion.runAsync({ id, completedOn })).catch(() => {}) // já avisado

  const erase = useOptimistic<string>({
    scope: SCOPE,
    mutate: (id) => deleteTask(supabase, id),
    apply: (queryClient, id) => queryClient.setQueryData<Task[]>(['tasks'], (list) => list?.filter((t) => t.id !== id)),
    keys: KEYS,
  })

  const reopen = (task: Task) => setCompleted(task.id, null)

  return {
    add: create.runAsync,
    update: write,
    complete(task) {
      setCompleted(task.id, today)
      toast.show({ message: 'Tarefa concluída.', onUndo: () => reopen(task) })
    },
    reopen,
    remove: (task) => erase.runAsync(task.id),
  }
}

export function useTasks(): TaskActions & { query: UseQueryResult<Task[]>; tasks: Task[] } {
  const query = useQuery(tasksQuery(supabase))
  return { query, tasks: query.data ?? [], ...useTaskActions() }
}

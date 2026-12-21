import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { tasksQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { deleteTask, saveTask, updateTask, type TaskPatch } from '../../data/tasks'
import type { Task } from '../../domain/tasks'

/** Todas as gravações de tarefa usam o mesmo escopo: saem em ordem e se desfazem juntas. */
const SCOPE = 'tasks'
const KEYS = [['tasks']]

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

  const create = useOptimistic<Task>({
    scope: SCOPE,
    mutate: (task) => saveTask(supabase, task),
    apply: (queryClient, task) =>
      queryClient.setQueryData<Task[]>(['tasks'], (list) => (list?.some((t) => t.id === task.id) ? list : list && [...list, task])),
    keys: KEYS,
  })

  const change = useOptimistic<{ id: string; patch: TaskPatch }>({
    scope: SCOPE,
    mutate: ({ id, patch }) => updateTask(supabase, id, patch),
    apply: (queryClient, { id, patch }) =>
      queryClient.setQueryData<Task[]>(['tasks'], (list) => list?.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    keys: KEYS,
  })

  const erase = useOptimistic<string>({
    scope: SCOPE,
    mutate: (id) => deleteTask(supabase, id),
    apply: (queryClient, id) => queryClient.setQueryData<Task[]>(['tasks'], (list) => list?.filter((t) => t.id !== id)),
    keys: KEYS,
  })

  const reopen = (task: Task) => change.run({ id: task.id, patch: { completedOn: null } })

  return {
    add: create.runAsync,
    update: (id, patch) => change.runAsync({ id, patch }),
    complete(task) {
      change.run({ id: task.id, patch: { completedOn: today } })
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

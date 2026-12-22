import type { MutationFunction, QueryClient, QueryKey } from '@tanstack/react-query'
import { ensureWeekCopy, listBaseBlocks, updateWeekBlock } from '../data/agenda'
import { setHabitDone } from '../data/habits'
import { supabase } from '../data/supabase'
import { saveTask, updateTask } from '../data/tasks'
import type { BaseBlock, WeekBlock } from '../domain/agenda'
import type { CalendarDate } from '../domain/dates'
import type { Task } from '../domain/tasks'
import { retryDelay, retryOffline } from './network'

/** Escopo de todas as gravações da agenda: saem em ordem e se desfazem juntas. */
export const AGENDA_SCOPE = 'agenda'

/**
 * Os dados de cada ação offline. Vão para o aparelho, então só têm o que vira JSON: nada de funções,
 * `Map`, `Set` ou `Date`.
 */
export interface OfflineVars {
  'habit.mark': { habitId: string; date: CalendarDate; done: boolean }
  /** `base` é a rotina que estava na tela: o `apply` precisa dela numa semana ainda sem cópia. */
  'week.mark': { start: CalendarDate; base: BaseBlock[]; id: string; patch: Pick<WeekBlock, 'done' | 'actualMinutes'> }
  'task.add': Task
  'task.complete': { id: string; completedOn: CalendarDate | null }
}

/** As gravações que esperam a internet numa fila e sobrevivem a fechar o app. Todas as outras exigem internet. */
export type OfflineAction = keyof OfflineVars

export interface OfflineActionSpec<V> {
  /** O mesmo escopo das outras gravações que mexem nas mesmas consultas. */
  scope: string
  /** Prefixos das consultas que a ação muda: relidas quando ela termina. */
  keys: QueryKey[]
  mutate(vars: V): Promise<void>
}

export const OFFLINE_ACTIONS: { [A in OfflineAction]: OfflineActionSpec<OfflineVars[A]> } = {
  'habit.mark': {
    scope: 'done',
    keys: [['done']],
    mutate: ({ habitId, date, done }) => setHabitDone(supabase, habitId, date, done),
  },
  'week.mark': {
    scope: AGENDA_SCOPE,
    keys: [['week'], ['weeksFrom']],
    // A cópia vem antes, com a rotina do banco: a semana pode não ter cópia, e a rotina da tela pode estar velha.
    async mutate({ start, id, patch }) {
      await ensureWeekCopy(supabase, start, await listBaseBlocks(supabase))
      await updateWeekBlock(supabase, id, patch)
    },
  },
  'task.add': {
    scope: 'tasks',
    keys: [['tasks']],
    mutate: (task) => saveTask(supabase, task),
  },
  'task.complete': {
    scope: 'tasks',
    keys: [['tasks']],
    mutate: ({ id, completedOn }) => updateTask(supabase, id, { completedOn }),
  },
}

const ACTIONS = Object.keys(OFFLINE_ACTIONS) as OfflineAction[]

/**
 * A função que envia a ação. É a mesma na tela e na ação restaurada do aparelho, e lê `OFFLINE_ACTIONS` só na
 * hora de enviar (os testes trocam o `mutate`).
 */
const senders = Object.fromEntries(
  ACTIONS.map((action) => [action, (vars: unknown) => (OFFLINE_ACTIONS[action].mutate as (v: unknown) => Promise<void>)(vars)]),
) as unknown as { [A in OfflineAction]: MutationFunction<void, OfflineVars[A]> }

export function sendAction<A extends OfflineAction>(action: A): MutationFunction<void, OfflineVars[A]> {
  return senders[action]
}

/** A chave da mutação: o escopo vem antes, para contar as pendentes do escopo por prefixo. */
export function actionKey(action: OfflineAction): [string, OfflineAction] {
  return [OFFLINE_ACTIONS[action].scope, action]
}

const lostListeners = new Set<() => void>()

/** Uma ação da fila foi recusada pelo banco e não vai ser enviada: a mudança se perdeu. */
export function notifyLostAction(): void {
  for (const listener of lostListeners) listener()
}

/** Devolve a função que para de escutar. */
export function onLostAction(listener: () => void): () => void {
  lostListeners.add(listener)
  return () => {
    lostListeners.delete(listener)
  }
}

/**
 * Registra as ações no client, para que as restauradas do aparelho saibam se enviar. Os `onError` e
 * `onSettled` daqui só valem para essas: as feitas na tela usam os do `useOptimistic`, que têm precedência.
 */
export function registerOfflineActions(queryClient: QueryClient): void {
  for (const action of ACTIONS) {
    const { scope, keys } = OFFLINE_ACTIONS[action]
    queryClient.setMutationDefaults(actionKey(action), {
      mutationFn: sendAction(action) as MutationFunction<void, unknown>,
      retry: retryOffline,
      retryDelay,
      onError: () => notifyLostAction(),
      onSettled: () => {
        // A que termina ainda conta. Com outra na fila, a releitura traria por cima o que ela ainda não enviou.
        if (queryClient.isMutating({ mutationKey: [scope] }) > 1) return
        for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey })
      },
    })
  }
}

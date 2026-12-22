import type { SupabaseClient } from '@supabase/supabase-js'
import { QueryClient, queryOptions } from '@tanstack/react-query'
import type { CalendarDate } from '../domain/dates'
import type { GoalLayer } from '../domain/goals'
import { registerOfflineActions } from '../offline/actions'
import {
  getStoredWeek,
  listBaseBlocks,
  listBlockTypes,
  listStoredWeeksFrom,
} from './agenda'
import { listChildGoals, listGoals } from './goals'
import { listDone, listHabits } from './habits'
import { getProfile } from './profile'
import { listTasks } from './tasks'

export function profileQuery(db: SupabaseClient) {
  return queryOptions({ queryKey: ['profile'], queryFn: () => getProfile(db) })
}

export function habitsQuery(db: SupabaseClient) {
  return queryOptions({ queryKey: ['habits'], queryFn: () => listHabits(db) })
}

/** Sem fim: a virada do dia não troca a chave, e sem internet as marcações de ontem seguem na tela. */
export function doneQuery(db: SupabaseClient, from: CalendarDate) {
  return queryOptions({ queryKey: ['done', from], queryFn: () => listDone(db, from) })
}

export function blockTypesQuery(db: SupabaseClient) {
  return queryOptions({ queryKey: ['blockTypes'], queryFn: () => listBlockTypes(db) })
}

export function baseBlocksQuery(db: SupabaseClient) {
  return queryOptions({ queryKey: ['baseBlocks'], queryFn: () => listBaseBlocks(db) })
}

export function storedWeekQuery(db: SupabaseClient, weekStart: CalendarDate) {
  return queryOptions({
    queryKey: ['week', weekStart],
    queryFn: () => getStoredWeek(db, weekStart),
  })
}

export function storedWeeksFromQuery(db: SupabaseClient, from: CalendarDate) {
  return queryOptions({
    queryKey: ['weeksFrom', from],
    queryFn: () => listStoredWeeksFrom(db, from),
  })
}

export function goalsQuery(db: SupabaseClient, layer: GoalLayer, period: string) {
  return queryOptions({
    queryKey: ['goals', layer, period],
    queryFn: () => listGoals(db, layer, period),
  })
}

export function childGoalsQuery(db: SupabaseClient, parentId: string) {
  return queryOptions({
    queryKey: ['childGoals', parentId],
    queryFn: () => listChildGoals(db, parentId),
  })
}

export function tasksQuery(db: SupabaseClient) {
  return queryOptions({ queryKey: ['tasks'], queryFn: () => listTasks(db) })
}

/** O client do app, já com as ações offline registradas (as restauradas do aparelho precisam delas). */
export function createQueryClient(): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Precisa ser ≥ maxAge do cache guardado, senão a consulta some antes de ser gravada.
        gcTime: 7 * 24 * 60 * 60 * 1000,
        // A Tarefa 4 relê depois de enviar a fila, não ao voltar a internet.
        refetchOnReconnect: false,
      },
    },
  })
  registerOfflineActions(queryClient)
  return queryClient
}

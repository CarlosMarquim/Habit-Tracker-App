import type { SupabaseClient } from '@supabase/supabase-js'
import { QueryClient, queryOptions } from '@tanstack/react-query'
import type { CalendarDate } from '../domain/dates'
import type { GoalLayer } from '../domain/goals'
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

export function doneQuery(db: SupabaseClient, from: CalendarDate, to: CalendarDate) {
  return queryOptions({ queryKey: ['done', from, to], queryFn: () => listDone(db, from, to) })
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

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
}

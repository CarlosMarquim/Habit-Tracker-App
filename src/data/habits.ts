import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarDate } from '../domain/dates'
import type { DoneIndex } from '../domain/habits'
import { doneIndexFromRows, habitFromRow, habitToRow } from './mappers'
import type { HabitRecord } from './records'
import type { HabitLogRow, HabitRow } from './rows'

export async function listHabits(db: SupabaseClient): Promise<HabitRecord[]> {
  const { data, error } = await db.from('habits').select('*').order('position', { ascending: true })
  if (error) throw error
  return (data as HabitRow[]).map(habitFromRow)
}

export async function saveHabit(db: SupabaseClient, habit: HabitRecord): Promise<void> {
  const { error } = await db.from('habits').upsert(habitToRow(habit))
  if (error) throw error
}

export async function deleteHabit(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('habits').delete().eq('id', id)
  if (error) throw error
}

export async function listDone(
  db: SupabaseClient,
  from: CalendarDate,
  to: CalendarDate,
): Promise<DoneIndex> {
  const { data, error } = await db
    .from('habit_logs')
    .select('*')
    .gte('date', from)
    .lte('date', to)
  if (error) throw error
  return doneIndexFromRows(data as HabitLogRow[])
}

export async function setHabitDone(
  db: SupabaseClient,
  habitId: string,
  date: CalendarDate,
  done: boolean,
): Promise<void> {
  const { error } = await db
    .from('habit_logs')
    .upsert({ habit_id: habitId, date, done })
  if (error) throw error
}

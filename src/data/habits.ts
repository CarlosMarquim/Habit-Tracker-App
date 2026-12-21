import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarDate } from '../domain/dates'
import type { DoneIndex } from '../domain/habits'
import { fetchAll } from './fetchAll'
import { doneIndexFromRows, habitFromRow, habitToRow } from './mappers'
import type { HabitRecord } from './records'
import type { HabitLogRow, HabitRow } from './rows'

export async function listHabits(db: SupabaseClient): Promise<HabitRecord[]> {
  const { data, error } = await db
    .from('habits')
    .select('*').order('position', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return (data as HabitRow[]).map(habitFromRow)
}

export async function saveHabit(db: SupabaseClient, habit: HabitRecord): Promise<void> {
  const { error } = await db.from('habits').upsert(habitToRow(habit))
  if (error) throw error
}

/** Vários hábitos de uma vez, num upsert só: criar vários ou gravar a ordem nova ou é tudo ou nada. */
export async function saveHabits(db: SupabaseClient, habits: HabitRecord[]): Promise<void> {
  if (habits.length === 0) return
  const { error } = await db.from('habits').upsert(habits.map(habitToRow))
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
  // Só os registros "feito" importam (o índice ignora os desmarcados). Paginado por causa do
  // limite de 1000 linhas da API; a ordem fixa evita pular ou repetir linhas entre páginas.
  const rows = await fetchAll<HabitLogRow>((lo, hi) =>
    db
      .from('habit_logs')
      .select('*')
      .eq('done', true)
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: true })
      .order('habit_id', { ascending: true })
      .range(lo, hi),
  )
  return doneIndexFromRows(rows)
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

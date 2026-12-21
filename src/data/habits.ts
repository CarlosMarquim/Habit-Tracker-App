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

/** O hábito não está no banco: foi apagado em outro aparelho. */
export class HabitGoneError extends Error {
  constructor() {
    super('Este hábito não existe mais.')
    this.name = 'HabitGoneError'
  }
}

/** Os campos que dá para mudar de um hábito que já existe. A posição só muda por `reorderHabits`. */
export type HabitPatch = Partial<Pick<HabitRecord, 'name' | 'icon' | 'targetText' | 'periods'>>

/**
 * Muda só os campos enviados, numa linha que já existe: um hábito apagado em outro aparelho
 * não volta (falha com `HabitGoneError`), e o resto da linha (que pode ter mudado lá) não é regravado.
 */
export async function updateHabit(db: SupabaseClient, id: string, patch: HabitPatch): Promise<void> {
  const columns: Partial<Pick<HabitRow, 'name' | 'icon' | 'target_text' | 'periods'>> = {}
  if (patch.name !== undefined) columns.name = patch.name
  if (patch.icon !== undefined) columns.icon = patch.icon
  if (patch.targetText !== undefined) columns.target_text = patch.targetText
  if (patch.periods !== undefined) columns.periods = patch.periods.map((p) => ({ start: p.start, end: p.end }))
  if (Object.keys(columns).length === 0) return
  const { data, error } = await db.from('habits').update(columns).eq('id', id).select('id')
  if (error) throw error
  if (data.length === 0) throw new HabitGoneError()
}

/**
 * Grava a ordem nova: relê o banco, muda só `position` dos hábitos que ainda existem (os que a lista
 * não traz vão depois, na ordem de agora; ids que já não existem são ignorados) e faz um upsert só.
 */
export async function reorderHabits(db: SupabaseClient, ids: string[]): Promise<void> {
  const current = await listHabits(db)
  const listed = new Set(ids)
  const byId = new Map(current.map((habit) => [habit.id, habit]))
  const ordered = [...ids.flatMap((id) => byId.get(id) ?? []), ...current.filter((habit) => !listed.has(habit.id))]
  const changed = ordered.flatMap((habit, i) => (habit.position === i + 1 ? [] : [{ ...habit, position: i + 1 }]))
  await saveHabits(db, changed)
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

import type { QueryKey } from '@tanstack/react-query'
import type { HabitRecord } from '../data/records'
import { eachDay, type CalendarDate } from '../domain/dates'
import { firstDay, type ActivityPeriod, type DoneIndex } from '../domain/habits'

/** Um hábito de teste. Sem `periods`, está ativo desde `start`. */
export function habito(id: string, name: string, start: CalendarDate, extra: { targetText?: string; periods?: ActivityPeriod[] } = {}): HabitRecord {
  return { id, name, icon: 'livro', color: 'accent', targetText: null, position: 0, periods: [{ start, end: null }], ...extra }
}

/** Marca os mesmos hábitos em todos os dias do intervalo; `outros` troca dias específicos. */
export function feitos(from: CalendarDate, to: CalendarDate, ids: string[], outros: Record<CalendarDate, string[]> = {}): DoneIndex {
  const dias = new Map(eachDay(from, to).map((d) => [d, new Set(ids)]))
  for (const [dia, lista] of Object.entries(outros)) dias.set(dia, new Set(lista))
  return dias
}

/**
 * Alguém que já usa o app: tem um hábito, arquivado (Hoje continua vazio). Sem hábitos e sem a marca, as
 * abas levam ao primeiro uso.
 */
export const jaComecou: [QueryKey, unknown] = [['habits'], [habito('antigo', 'Antigo', '2026-01-05', { periods: [{ start: '2026-01-05', end: '2026-01-10' }] })]]

/** O cache como as consultas de hábitos o deixariam. */
export function seedHabitos(habits: HabitRecord[], done: DoneIndex, today: CalendarDate): [QueryKey, unknown][] {
  const first = firstDay(habits)
  return [
    [['profile'], { id: 'u1', name: 'Ana', theme: 'system' }],
    [['habits'], habits],
    ...(first === null ? [] : [[['done', first, today], done] as [QueryKey, unknown]]),
  ]
}

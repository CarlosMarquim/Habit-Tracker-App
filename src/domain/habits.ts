import { addDays, diffDays, monthDays, type CalendarDate } from './dates'

/** `end` é exclusivo: no dia do arquivamento o hábito já não conta. */
export interface ActivityPeriod { start: CalendarDate; end: CalendarDate | null }
export interface Habit { id: string; periods: ActivityPeriod[] }
/** data → ids dos hábitos feitos */
export type DoneIndex = ReadonlyMap<CalendarDate, ReadonlySet<string>>

export function isDone(done: DoneIndex, habitId: string, date: CalendarDate): boolean {
  return done.get(date)?.has(habitId) ?? false
}

export function isActiveOn(habit: Habit, date: CalendarDate): boolean {
  return habit.periods.some((p) => p.start <= date && (p.end === null || date < p.end))
}

/** Dia de criação ou de desarquivamento. */
export function startsPeriodOn(habit: Habit, date: CalendarDate): boolean {
  return habit.periods.some((p) => p.start === date)
}

/** Hábitos ativos na data, exceto os que começam um período nela e não foram marcados. */
export function countedHabits(habits: Habit[], date: CalendarDate, done: DoneIndex): Habit[] {
  return habits.filter(
    (habit) => isActiveOn(habit, date) && (!startsPeriodOn(habit, date) || isDone(done, habit.id, date)),
  )
}

/** O início mais antigo entre todos os períodos. */
export function firstDay(habits: Habit[]): CalendarDate | null {
  let first: CalendarDate | null = null
  for (const habit of habits) {
    for (const period of habit.periods) {
      if (first === null || period.start < first) first = period.start
    }
  }
  return first
}

export function canEditDay(date: CalendarDate, today: CalendarDate): boolean {
  return date === today || date === addDays(today, -1)
}

/** Só dá para marcar hoje ou ontem, e só num dia em que o hábito estava ativo. */
export function canToggleHabit(habit: Habit, date: CalendarDate, today: CalendarDate): boolean {
  return canEditDay(date, today) && isActiveOn(habit, date)
}

export function canDeleteHabit(habit: Habit, today: CalendarDate): boolean {
  return habit.periods[0]?.start === today
}

export function archiveHabit(habit: Habit, on: CalendarDate): Habit {
  const last = habit.periods[habit.periods.length - 1]
  if (!last || last.end !== null) return habit
  const periods = habit.periods.slice(0, -1)
  if (last.start !== on) periods.push({ start: last.start, end: on })
  return { ...habit, periods }
}

export function unarchiveHabit(habit: Habit, on: CalendarDate): Habit {
  if (isActiveOn(habit, on)) return habit
  const last = habit.periods[habit.periods.length - 1]
  if (last && last.end === on) {
    return { ...habit, periods: [...habit.periods.slice(0, -1), { start: last.start, end: null }] }
  }
  return { ...habit, periods: [...habit.periods, { start: on, end: null }] }
}

/** Dia número N desde o primeiro hábito; não zera ao arquivar. 0 sem hábitos. */
export function caveDay(habits: Habit[], today: CalendarDate): number {
  const first = firstDay(habits)
  return first === null ? 0 : diffDays(today, first) + 1
}

/** Dias feitos sobre dias em que o hábito contou no mês, até hoje. Hoje só entra se estiver marcado. */
export function monthTally(habit: Habit, done: DoneIndex, today: CalendarDate): { done: number; counted: number } {
  const [year, month] = today.split('-').map(Number)
  let doneDays = 0
  let counted = 0
  for (const day of monthDays(year, month)) {
    if (day > today) break
    const marked = isDone(done, habit.id, day)
    if (day === today && !marked) continue
    if (countedHabits([habit], day, done).length === 0) continue
    counted += 1
    if (marked) doneDays += 1
  }
  return { done: doneDays, counted }
}

/** Hábitos que contam na data e não foram feitos. */
export function unmarkedOn(habits: Habit[], done: DoneIndex, date: CalendarDate): Habit[] {
  return countedHabits(habits, date, done).filter((habit) => !isDone(done, habit.id, date))
}

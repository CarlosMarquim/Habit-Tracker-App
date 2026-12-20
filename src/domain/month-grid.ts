import { monthDays, type CalendarDate } from './dates'
import { isActiveOn, isDone, startsPeriodOn, type DoneIndex, type Habit } from './habits'
import type { DayStatus, StreakResult } from './streak'

export type CellState = 'done' | 'missed' | 'empty' | 'neutral'
export type DayRowState = DayStatus | 'pending' | 'future'
export interface MonthGrid {
  days: CalendarDate[]
  rows: { habitId: string; cells: CellState[] }[]
  /** A linha extra com o estado de cada dia. */
  dayRow: DayRowState[]
}

function cellState(habit: Habit, done: DoneIndex, day: CalendarDate, today: CalendarDate): CellState {
  if (day > today) return 'empty'
  if (!isActiveOn(habit, day)) return 'neutral'
  const marked = isDone(done, habit.id, day)
  if (day === today) return marked ? 'done' : 'empty'
  if (marked) return 'done'
  if (startsPeriodOn(habit, day)) return 'neutral'
  return 'missed'
}

function dayRowState(streak: StreakResult, day: CalendarDate, today: CalendarDate): DayRowState {
  if (day > today) return 'future'
  if (day === today) return streak.todayLit ? 'lit' : 'pending'
  return streak.history.get(day) ?? 'neutral'
}

export function buildMonthGrid(
  habits: Habit[], done: DoneIndex, streak: StreakResult, year: number, month: number, today: CalendarDate,
): MonthGrid {
  const days = monthDays(year, month)
  const rows = habits
    .filter((habit) => days.some((day) => day <= today && isActiveOn(habit, day)))
    .map((habit) => ({ habitId: habit.id, cells: days.map((day) => cellState(habit, done, day, today)) }))
  return { days, rows, dayRow: days.map((day) => dayRowState(streak, day, today)) }
}

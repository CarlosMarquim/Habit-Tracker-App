import { eachDay, addDays, weekStart, type CalendarDate } from './dates'
import { countedHabits, firstDay, isDone, type DoneIndex, type Habit } from './habits'

export const MILESTONES = [7, 30, 100, 180, 365, 730] as const
export type DayStatus = 'lit' | 'frozen' | 'out' | 'neutral'

/** Quantos hábitos podem faltar para o dia acender. */
export function tolerance(countedCount: number): 0 | 1 {
  return countedCount >= 3 ? 1 : 0
}

export interface StreakResult {
  current: number
  todayLit: boolean
  countedToday: number
  doneToday: number
  missingToLight: number
  freezeAvailable: boolean
  history: ReadonlyMap<CalendarDate, DayStatus>
  milestoneToday: number | null
}

function countDone(counted: Habit[], done: DoneIndex, date: CalendarDate): number {
  return counted.filter((habit) => isDone(done, habit.id, date)).length
}

export function computeStreak(habits: Habit[], done: DoneIndex, today: CalendarDate): StreakResult {
  const history = new Map<CalendarDate, DayStatus>()
  const spentFreezes = new Set<CalendarDate>() // semanas (segunda-feira) com congelamento gasto
  let streak = 0

  const first = firstDay(habits)
  if (first !== null) {
    for (const day of eachDay(first, addDays(today, -1))) {
      const counted = countedHabits(habits, day, done)
      if (counted.length === 0) {
        history.set(day, 'neutral')
        continue
      }
      const failures = counted.length - countDone(counted, done, day)
      const week = weekStart(day)
      if (failures <= tolerance(counted.length)) {
        streak += 1
        history.set(day, 'lit')
      } else if (streak > 0 && !spentFreezes.has(week)) {
        spentFreezes.add(week)
        history.set(day, 'frozen')
      } else {
        streak = 0
        history.set(day, 'out')
      }
    }
  }

  const countedNow = countedHabits(habits, today, done)
  const doneToday = countDone(countedNow, done, today)
  const missingToLight =
    countedNow.length === 0 ? 0 : Math.max(0, countedNow.length - tolerance(countedNow.length) - doneToday)
  const todayLit = countedNow.length > 0 && missingToLight === 0
  const current = todayLit ? streak + 1 : streak
  const milestoneToday = todayLit && (MILESTONES as readonly number[]).includes(current) ? current : null

  return {
    current,
    todayLit,
    countedToday: countedNow.length,
    doneToday,
    missingToLight,
    freezeAvailable: !spentFreezes.has(weekStart(today)),
    history,
    milestoneToday,
  }
}

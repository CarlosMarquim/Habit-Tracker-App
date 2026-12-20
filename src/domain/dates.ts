export type CalendarDate = string // 'YYYY-MM-DD'
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7 // 1 = segunda

const MS_PER_DAY = 86_400_000

function pad(n: number, size: number): string {
  return String(n).padStart(size, '0')
}

function toUtcMs(date: CalendarDate): number {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function fromUtcMs(ms: number): CalendarDate {
  const d = new Date(ms)
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`
}

/** Única função que lê o relógio e a hora local do aparelho. */
export function today(now: Date = new Date()): CalendarDate {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return fromUtcMs(toUtcMs(date) + days * MS_PER_DAY)
}

/** a − b, em dias. */
export function diffDays(a: CalendarDate, b: CalendarDate): number {
  return Math.round((toUtcMs(a) - toUtcMs(b)) / MS_PER_DAY)
}

export function dayOfWeek(date: CalendarDate): Weekday {
  const utcDay = new Date(toUtcMs(date)).getUTCDay() // 0 = domingo
  return (utcDay === 0 ? 7 : utcDay) as Weekday
}

/** A segunda-feira da semana da data. */
export function weekStart(date: CalendarDate): CalendarDate {
  return addDays(date, 1 - dayOfWeek(date))
}

/** 7 datas, de segunda a domingo. */
export function weekDays(weekStartDate: CalendarDate): CalendarDate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartDate, i))
}

/** Inclusivo nas duas pontas; [] se from > to. */
export function eachDay(from: CalendarDate, to: CalendarDate): CalendarDate[] {
  const count = diffDays(to, from) + 1
  return Array.from({ length: Math.max(count, 0) }, (_, i) => addDays(from, i))
}

/** month de 1 a 12. */
export function monthDays(year: number, month: number): CalendarDate[] {
  const first = fromUtcMs(Date.UTC(year, month - 1, 1))
  const last = fromUtcMs(Date.UTC(year, month, 0))
  return eachDay(first, last)
}

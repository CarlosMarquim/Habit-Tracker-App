import { dayOfWeek, weekDays, weekStart, type CalendarDate, type Weekday } from './dates'

export type Time = string // 'HH:MM', 24 h

export interface BaseBlock {
  id: string
  weekday: Weekday
  start: Time
  end: Time
  typeId: string
  detail: string | null
}

export interface WeekBlock {
  id: string
  date: CalendarDate
  start: Time
  end: Time
  typeId: string
  detail: string | null
  done: boolean
  actualMinutes: number | null
  origin: 'base' | 'adhoc'
}

/** Existir = a semana virou cópia própria. */
export interface StoredWeek {
  weekStart: CalendarDate
  blocks: WeekBlock[]
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

export function isValidBlockTime(start: Time, end: Time): boolean {
  return TIME_PATTERN.test(start) && TIME_PATTERN.test(end) && start < end
}

function toMinutes(time: Time): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function blockMinutes(block: { start: Time; end: Time }): number {
  return toMinutes(block.end) - toMinutes(block.start)
}

function byDateThenStart(a: WeekBlock, b: WeekBlock): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.start !== b.start) return a.start < b.start ? -1 : 1
  return 0
}

export function materializeWeek(weekStartDate: CalendarDate, base: BaseBlock[]): WeekBlock[] {
  const days = weekDays(weekStartDate)
  return base
    .map((b): WeekBlock => {
      const date = days[b.weekday - 1]
      return {
        id: `${b.id}@${date}`,
        date,
        start: b.start,
        end: b.end,
        typeId: b.typeId,
        detail: b.detail,
        done: false,
        actualMinutes: null,
        origin: 'base',
      }
    })
    .sort(byDateThenStart)
}

export function blocksForWeek(weekStartDate: CalendarDate, base: BaseBlock[], stored?: StoredWeek | null): WeekBlock[] {
  return stored ? stored.blocks : materializeWeek(weekStartDate, base)
}

export function needsOwnCopy(weekStartDate: CalendarDate, today: CalendarDate, stored?: StoredWeek | null): boolean {
  return !stored && weekStartDate <= weekStart(today)
}

export function canEditWeek(weekStartDate: CalendarDate, today: CalendarDate): boolean {
  return weekStartDate >= weekStart(today)
}

export function weeksAffectedByBaseChange(stored: StoredWeek[], today: CalendarDate): CalendarDate[] {
  const current = weekStart(today)
  return stored
    .map((w) => w.weekStart)
    .filter((start) => start > current)
    .sort()
}

export function repeatWeek(previous: WeekBlock[], targetWeekStart: CalendarDate, newId: () => string): WeekBlock[] {
  const days = weekDays(targetWeekStart)
  return previous.map((b) => ({
    ...b,
    id: newId(),
    date: days[dayOfWeek(b.date) - 1],
    done: false,
    actualMinutes: null,
  }))
}

export function setBlockDone(block: WeekBlock, done: boolean): WeekBlock {
  return {
    ...block,
    done,
    actualMinutes: done ? (block.actualMinutes ?? blockMinutes(block)) : null,
  }
}

export function currentBlock(blocks: WeekBlock[], date: CalendarDate, now: Time): WeekBlock | null {
  const running = blocks.filter((b) => b.date === date && b.start <= now && now < b.end)
  if (running.length === 0) return null
  return running.reduce((latest, b) => (b.start >= latest.start ? b : latest))
}

import type { DoneIndex, Habit } from './habits'

export const h = (id: string, ...periods: [string, string | null][]): Habit =>
  ({ id, periods: periods.map(([start, end]) => ({ start, end })) })
export const doneIdx = (entries: Record<string, string[]>): DoneIndex =>
  new Map(Object.entries(entries).map(([d, ids]) => [d, new Set(ids)]))

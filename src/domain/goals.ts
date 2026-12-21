import { blockMinutes, type WeekBlock } from './agenda'
import { addDays, monthDays, weekStart, type CalendarDate } from './dates'

export type GoalLayer = 'year' | 'month' | 'week'

export interface Goal {
  id: string
  layer: GoalLayer
  period: string
  title: string
  kind: 'check' | 'number'
  target: number | null
  unit: string | null
  manualProgress: number
  done: boolean
  parentId: string | null
  linkedTypeIds: string[]
  autoMode: 'hours' | 'times' | null // só em metas da semana
}

export interface AutoProgress {
  done: number
  planned: number
  shortfall: boolean
}

export function periodKey(layer: GoalLayer, date: CalendarDate): string {
  if (layer === 'year') return date.slice(0, 4)
  if (layer === 'month') return date.slice(0, 7)
  return weekStart(date)
}

export function canLinkTo(child: GoalLayer, parent: GoalLayer): boolean {
  if (child === 'week') return parent === 'month' || parent === 'year'
  if (child === 'month') return parent === 'year'
  return false
}

export function isAutomatic(goal: Goal): boolean {
  return goal.layer === 'week' && goal.kind === 'number' && goal.linkedTypeIds.length > 0 && goal.autoMode !== null
}

export function weeklyAutoProgress(goal: Goal, weekBlocks: WeekBlock[], today: CalendarDate): AutoProgress {
  const linked = weekBlocks.filter((b) => goal.linkedTypeIds.includes(b.typeId))
  const finished = linked.filter((b) => b.done)
  const upcoming = linked.filter((b) => !b.done && b.date >= today)

  let done: number
  let planned: number
  if (goal.autoMode === 'hours') {
    done = finished.reduce((sum, b) => sum + (b.actualMinutes ?? 0), 0) / 60
    planned = done + upcoming.reduce((sum, b) => sum + blockMinutes(b), 0) / 60
  } else {
    done = finished.length
    planned = done + upcoming.length
  }
  return { done, planned, shortfall: goal.target !== null && planned < goal.target }
}

export function isGoalComplete(goal: Goal, autoDone?: number): boolean {
  if (goal.kind === 'check') return goal.done
  if (goal.target === null) return false
  return (autoDone ?? goal.manualProgress) >= goal.target
}

export function pendingGoals(
  goals: Goal[],
  layer: GoalLayer,
  period: string,
  autoDoneById?: ReadonlyMap<string, number>,
): Goal[] {
  return goals.filter(
    (g) =>
      g.layer === layer &&
      g.period === period &&
      !isGoalComplete(g, isAutomatic(g) ? autoDoneById?.get(g.id) : undefined),
  )
}

/** Primeiro e último dia do período. */
export function periodDays(layer: GoalLayer, period: string): { from: CalendarDate; to: CalendarDate } {
  if (layer === 'week') return { from: period, to: addDays(period, 6) }
  if (layer === 'year') return { from: `${period}-01-01`, to: `${period}-12-31` }
  const [year, month] = period.split('-').map(Number)
  const days = monthDays(year, month)
  return { from: days[0], to: days[days.length - 1] }
}

/** O período `by` posições adiante (ou atrás, se negativo). */
export function shiftPeriod(layer: GoalLayer, period: string, by: number): string {
  if (layer === 'week') return addDays(period, 7 * by)
  if (layer === 'year') return String(Number(period) + by)
  const [year, month] = period.split('-').map(Number)
  const index = year * 12 + (month - 1) + by
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

export function periodsOverlap(aLayer: GoalLayer, aPeriod: string, bLayer: GoalLayer, bPeriod: string): boolean {
  const a = periodDays(aLayer, aPeriod)
  const b = periodDays(bLayer, bPeriod)
  return a.from <= b.to && b.from <= a.to
}

/** Os períodos em que pode estar a meta-mãe. A semana na virada toca dois meses, e até dois anos. */
export function parentPeriods(layer: GoalLayer, period: string): { layer: GoalLayer; period: string }[] {
  const { from, to } = periodDays(layer, period)
  return (['month', 'year'] as const)
    .filter((parent) => canLinkTo(layer, parent))
    .flatMap((parent) => [...new Set([periodKey(parent, from), periodKey(parent, to)])].map((key) => ({ layer: parent, period: key })))
}

/** A meta diz que soma da agenda, mas não tem tipos: a gravação parou entre a meta e as ligações. */
export function isHalfSaved(goal: Goal): boolean {
  return goal.autoMode !== null && goal.linkedTypeIds.length === 0
}

/** Metas pendentes que ainda não existem (pelo título) no período atual. De títulos iguais, só a primeira. */
export function carryCandidates(pending: Goal[], current: Goal[]): Goal[] {
  const titles = new Set(current.filter((g) => !isHalfSaved(g)).map((g) => g.title))
  return pending.filter((g) => {
    if (titles.has(g.title)) return false
    titles.add(g.title)
    return true
  })
}

/** Copia a meta para um novo período. A meta-mãe só continua se ainda cobrir o novo período. */
export function carryOver(goal: Goal, newPeriod: string, newId: string, parent: Goal | null): Goal {
  const keepParent =
    parent !== null &&
    parent.id === goal.parentId &&
    periodsOverlap(goal.layer, newPeriod, parent.layer, parent.period)
  return {
    ...goal,
    id: newId,
    period: newPeriod,
    done: false,
    manualProgress: 0,
    parentId: keepParent ? parent.id : null,
    linkedTypeIds: [...goal.linkedTypeIds],
  }
}

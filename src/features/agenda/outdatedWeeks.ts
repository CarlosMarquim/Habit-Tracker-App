import { useSyncExternalStore } from 'react'
import type { CalendarDate } from '../../domain/dates'
import { clearFlag, readFlag, setFlag } from '../../lib/storage'

/*
 * As semanas que já estavam guardadas quando a rotina mudou, por conta, lembradas neste aparelho. Cada
 * uma tem a sua marca: uma semana criada depois não tem marca, porque já nasceu com a rotina nova.
 */
const keyOf = (userId: string, week: CalendarDate) => `rotina-mudou:${userId}:${week}`

/** O que o aparelho não conseguiu guardar vale até o app fechar. */
const session = new Set<string>()
const listeners = new Set<() => void>()
let version = 0

function changed() {
  version += 1
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function markOutdated(userId: string, weeks: CalendarDate[]): void {
  for (const week of weeks) {
    const key = keyOf(userId, week)
    setFlag(key)
    if (!readFlag(key)) session.add(key)
  }
  changed()
}

/** A semana foi refeita, ou a pessoa preferiu mantê-la como está. */
export function clearOutdated(userId: string, weeks: CalendarDate[]): void {
  for (const week of weeks) {
    const key = keyOf(userId, week)
    clearFlag(key)
    session.delete(key)
  }
  changed()
}

/** Diz se a semana ficou com o plano antigo; quem usa é redesenhado quando isso muda. */
export function useIsOutdated(userId: string | undefined): (week: CalendarDate) => boolean {
  useSyncExternalStore(subscribe, () => version)
  return (week) => userId !== undefined && (session.has(keyOf(userId, week)) || readFlag(keyOf(userId, week)))
}

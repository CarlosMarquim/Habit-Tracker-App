import { addDays, type CalendarDate } from '../../domain/dates'
import type { StreakResult } from '../../domain/streak'
import type { FireState } from '../../ui/Flame'

/** 'Falta 1 para acender' ou 'Faltam 2 para acender' */
export function missingText(missing: number): string {
  return `${missing === 1 ? 'Falta' : 'Faltam'} ${missing} para acender`
}

/** O que o topo de Hoje mostra. Brasa e recomeço falam de ontem e só valem enquanto hoje não acende. */
export function fireView(s: StreakResult, today: CalendarDate, caveDay: number): { state: FireState; message: string } {
  if (s.countedToday === 0) return { state: 'pendente', message: 'Hoje não conta para o fogo.' }
  if (s.milestoneToday !== null) return { state: 'marco', message: `${s.milestoneToday} dias. Marco alcançado.` }
  if (s.todayLit) return { state: 'aceso', message: `Dia ${caveDay}. Fogo aceso.` }
  const yesterday = s.history.get(addDays(today, -1))
  if (yesterday === 'frozen') return { state: 'brasa', message: 'Brasa. Hoje você reacende.' }
  if (yesterday === 'out') return { state: 'apagado', message: 'De volta à caverna. Hoje o fogo recomeça.' }
  return { state: 'pendente', message: `${missingText(s.missingToLight)}.` }
}

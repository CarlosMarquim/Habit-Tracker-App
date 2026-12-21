import { dayOfWeek, diffDays, weekDays, type CalendarDate, type Weekday } from './dates'
import type { GoalLayer } from './goals'

const WEEKDAYS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function parts(date: CalendarDate): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

function weekdayName(date: CalendarDate): string {
  return WEEKDAYS[dayOfWeek(date) - 1]
}

/** 'Segunda' */
export function weekdayTitle(weekday: Weekday): string {
  return capitalize(WEEKDAYS[weekday - 1])
}

/** 'Seg' */
export function shortWeekday(weekday: Weekday): string {
  return weekdayTitle(weekday).slice(0, 3)
}

/** 'D de mês', com o ano se for diferente do de `today`. */
function dayMonth(date: CalendarDate, today: CalendarDate): string {
  const { year, month, day } = parts(date)
  const text = `${day} de ${MONTHS[month - 1]}`
  return year === parts(today).year ? text : `${text} de ${year}`
}

/** 'Sexta, 18 de dezembro' */
export function dayTitle(date: CalendarDate): string {
  const { month, day } = parts(date)
  return `${capitalize(weekdayName(date))}, ${day} de ${MONTHS[month - 1]}`
}

/** '21 de dezembro' (sem o dia da semana e sem o ano) */
export function dayAndMonth(date: CalendarDate): string {
  const { month, day } = parts(date)
  return `${day} de ${MONTHS[month - 1]}`
}

/** 'Segunda, 14' */
export function shortDay(date: CalendarDate): string {
  return `${capitalize(weekdayName(date))}, ${parts(date).day}`
}

/** '14 a 20 de dezembro' ou '28 de dezembro a 3 de janeiro' */
export function weekRange(weekStartDate: CalendarDate): string {
  const days = weekDays(weekStartDate)
  const from = parts(days[0])
  const to = parts(days[6])
  if (from.month === to.month) return `${from.day} a ${to.day} de ${MONTHS[to.month - 1]}`
  return `${from.day} de ${MONTHS[from.month - 1]} a ${to.day} de ${MONTHS[to.month - 1]}`
}

/** Semana: o intervalo; mês: o nome (com o ano se não for o atual); ano: o ano. */
export function periodTitle(layer: GoalLayer, period: string, today: CalendarDate): string {
  if (layer === 'week') return weekRange(period)
  if (layer === 'year') return period
  const [year, month] = period.split('-').map(Number)
  const name = capitalize(MONTHS[month - 1])
  return year === parts(today).year ? name : `${name} de ${year}`
}

/** Prazo de tarefa: 'Hoje', 'Amanhã', 'Desde quinta', 'Domingo', '22 de dezembro'. */
export function dueLabel(due: CalendarDate, today: CalendarDate): string {
  if (due === today) return 'Hoje'
  if (due < today) {
    const late = diffDays(today, due)
    if (late <= 6) return `Desde ${weekdayName(due)}`
    const { day, month } = parts(due)
    return `Desde ${day} de ${MONTHS[month - 1]}`
  }
  const ahead = diffDays(due, today)
  if (ahead === 1) return 'Amanhã'
  const untilSunday = 7 - dayOfWeek(today)
  if (ahead <= untilSunday) return capitalize(weekdayName(due))
  return dayMonth(due, today)
}

/** Quando a tarefa foi concluída: 'Concluída hoje', 'Concluída ontem', 'Concluída em 12 de dezembro'. */
export function completedLabel(completedOn: CalendarDate, today: CalendarDate): string {
  if (completedOn === today) return 'Concluída hoje'
  if (diffDays(today, completedOn) === 1) return 'Concluída ontem'
  return `Concluída em ${dayMonth(completedOn, today)}`
}

/** Vírgula como separador, até 2 casas. */
export function formatNumber(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}

/** Aceita '7,5', '7.5', '0.500', '1.500' (mil e quinhentos) e '1.500,50'; recusa texto e negativo. */
export function parseNumber(text: string): number | null {
  const value = text.trim()
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(value)) return Number(value.replace(/\./g, '').replace(',', '.'))
  if (/^\d+([.,]\d+)?$/.test(value)) return Number(value.replace(',', '.'))
  return null
}

/** '45 min', '2 h', '1 h 30' */
export function formatMinutes(min: number): string {
  const total = Math.round(min)
  if (total < 60) return `${total} min`
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`
}

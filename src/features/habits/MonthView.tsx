import { useState, type ReactNode } from 'react'
import { monthDays, type CalendarDate } from '../../domain/dates'
import { dayTitle, periodTitle } from '../../domain/format'
import { firstDay } from '../../domain/habits'
import { buildMonthGrid, type CellState, type DayRowState } from '../../domain/month-grid'
import { HabitGrid, type GridCell, type GridDayState } from '../../ui/HabitGrid'
import { DaySheet } from './DaySheet'
import { useHabits } from './useHabits'

const CELL: Record<CellState, GridCell> = { done: 'f', missed: 'x', empty: 'e', neutral: 'n' }
const FIRE: Record<DayRowState, GridDayState> = { lit: 'aceso', frozen: 'brasa', out: 'apagado', neutral: '', pending: '', future: '' }
const FIRE_TEXT: Record<DayRowState, string> = {
  lit: 'fogo aceso', frozen: 'fogo em brasa', out: 'fogo apagado', pending: 'fogo ainda não aceso', neutral: '', future: '',
}

/** Meses entre dois dias, pelos números de ano e mês. */
function monthsBetween(from: CalendarDate, to: CalendarDate): number {
  const [fromYear, fromMonth] = from.split('-').map(Number)
  const [toYear, toMonth] = to.split('-').map(Number)
  return (toYear - fromYear) * 12 + (toMonth - fromMonth)
}

/** A grade do mês, só para ver. Tocar num dia abre a folha dele. */
export function MonthView(): ReactNode {
  const { habits, done, streak, today } = useHabits()
  // Quantos meses para trás; contado a partir de hoje, então a virada do dia não o desalinha.
  const [back, setBack] = useState(0)
  const [openDay, setOpenDay] = useState<CalendarDate | null>(null)

  const first = firstDay(habits)
  const oldest = first === null ? 0 : monthsBetween(first, today)
  const shown = Math.min(back, oldest) // se o primeiro hábito sumir, o mês mais antigo passa a ser outro
  const [todayYear, todayMonth] = today.split('-').map(Number)
  const index = todayYear * 12 + todayMonth - 1 - shown
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1

  const grid = buildMonthGrid(habits, done, streak, year, month, today)
  const days = grid.days.map((date, i) => {
    const future = date > today
    const states = grid.rows.map((row) => row.cells[i])
    const counted = states.filter((cell) => cell === 'done' || cell === 'missed' || (cell === 'empty' && !future)).length
    const feitos = states.filter((cell) => cell === 'done').length
    const parts = [dayTitle(date)]
    if (future) parts.push('ainda não chegou')
    else {
      if (counted > 0) parts.push(`${feitos} de ${counted} feitos`)
      if (FIRE_TEXT[grid.dayRow[i]]) parts.push(FIRE_TEXT[grid.dayRow[i]])
    }
    return { label: parts.join(', '), state: FIRE[grid.dayRow[i]], today: date === today, disabled: future }
  })

  return (
    <>
      <HabitGrid
        month={periodTitle('month', `${year}-${month}`, today)}
        days={days}
        habits={grid.rows.map((row) => ({
          name: habits.find((habit) => habit.id === row.habitId)?.name ?? '',
          cells: row.cells.map((cell) => CELL[cell]),
        }))}
        emptyText="Nenhum hábito neste mês."
        onDayClick={(i) => setOpenDay(monthDays(year, month)[i])}
        onPrev={() => setBack(shown + 1)}
        onNext={() => setBack(shown - 1)}
        prevDisabled={shown >= oldest}
        nextDisabled={shown <= 0}
      />
      <DaySheet date={openDay} onDateChange={setOpenDay} onClose={() => setOpenDay(null)} />
    </>
  )
}

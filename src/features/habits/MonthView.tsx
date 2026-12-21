import { useState, type ReactNode } from 'react'
import { monthDays, type CalendarDate } from '../../domain/dates'
import { dayTitle, periodTitle } from '../../domain/format'
import { countedHabits, firstDay, isDone } from '../../domain/habits'
import { buildMonthGrid, type CellState, type DayRowState } from '../../domain/month-grid'
import { HabitGrid, type GridCell, type GridDayState } from '../../ui/HabitGrid'
import { DaySheet } from './DaySheet'
import { useHabits } from './useHabits'

const CELL: Record<CellState, GridCell> = { done: 'f', missed: 'x', empty: 'e', neutral: 'n' }
const FIRE: Record<DayRowState, GridDayState> = { lit: 'aceso', frozen: 'brasa', out: 'apagado', neutral: '', pending: '', future: '' }
const FIRE_TEXT: Record<DayRowState, string> = {
  lit: 'fogo aceso', frozen: 'fogo em brasa', out: 'fogo apagado', pending: 'fogo ainda não aceso', neutral: '', future: '',
}

/** O mês como um número só (ano * 12 + mês - 1), para contar e comparar meses. */
function monthIndex(date: CalendarDate): number {
  const [year, month] = date.split('-').map(Number)
  return year * 12 + month - 1
}

/** A grade do mês, só para ver. Tocar num dia abre a folha dele. */
export function MonthView(): ReactNode {
  const { habits, done, streak, today } = useHabits()
  // `null` acompanha o mês atual, inclusive na virada do mês; um número fixa o mês que a pessoa foi ver.
  const [chosen, setChosen] = useState<number | null>(null)
  const [openDay, setOpenDay] = useState<CalendarDate | null>(null)

  const first = firstDay(habits)
  const newest = monthIndex(today)
  const oldest = first === null ? newest : Math.min(monthIndex(first), newest)
  const shown = Math.min(Math.max(chosen ?? newest, oldest), newest)
  const year = Math.floor(shown / 12)
  const month = (shown % 12) + 1

  const grid = buildMonthGrid(habits, done, streak, year, month, today)
  const days = grid.days.map((date, i) => {
    const future = date > today
    const counted = future ? [] : countedHabits(habits, date, done)
    const parts = [dayTitle(date)]
    if (future) parts.push('ainda não chegou')
    else if (counted.length > 0) {
      // Sem nenhum hábito na conta o dia é neutro (6.2, regra 6): nada de fogo no nome.
      parts.push(`${counted.filter((habit) => isDone(done, habit.id, date)).length} de ${counted.length} feitos`)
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
        onPrev={() => setChosen(shown - 1)}
        onNext={() => setChosen(shown + 1)}
        prevDisabled={shown <= oldest}
        nextDisabled={shown >= newest}
      />
      <DaySheet date={openDay} onDateChange={setOpenDay} onClose={() => setOpenDay(null)} />
    </>
  )
}

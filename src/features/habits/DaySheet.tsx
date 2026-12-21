import type { ReactNode } from 'react'
import type { HabitRecord } from '../../data/records'
import { addDays, dayOfWeek, type CalendarDate } from '../../domain/dates'
import { dayAndMonth, dayTitle } from '../../domain/format'
import { canEditDay, firstDay, isActiveOn, isDone } from '../../domain/habits'
import { computeStreak, type DayStatus, type StreakResult } from '../../domain/streak'
import { Flame, type FireState } from '../../ui/Flame'
import { HabitRow } from '../../ui/HabitRow'
import { Icon, type IconName } from '../../ui/Icon'
import { PeriodNav } from '../../ui/PeriodNav'
import { Sheet } from '../../ui/Sheet'
import { missingText } from '../today/fireView'
import { useHabits, useToggleHabit } from './useHabits'

export interface DaySheetProps {
  /** O dia aberto; `null` fecha a folha. */
  date: CalendarDate | null
  onDateChange: (date: CalendarDate) => void
  onClose: () => void
}

/** Os hábitos de um dia: hoje e ontem dá para marcar; os anteriores são só para ver. */
export function DaySheet({ date, onDateChange, onClose }: DaySheetProps): ReactNode {
  const { today } = useHabits()
  const { title, subtitle } = date === null ? { title: '', subtitle: undefined } : heading(date, today)
  return (
    <Sheet title={title} subtitle={subtitle} open={date !== null} onClose={onClose}>
      {date === null ? null : <Day date={date} title={title} onDateChange={onDateChange} />}
    </Sheet>
  )
}

function Day({ date, title, onDateChange }: { date: CalendarDate; title: string; onDateChange: (date: CalendarDate) => void }) {
  const { habits, active, done, streak, today } = useHabits()
  const toggle = useToggleHabit()
  const editable = canEditDay(date, today)
  const first = firstDay(habits)
  // O mesmo cálculo de Hoje, visto do dia aberto: diz quantos contam, quantos faltam e se acendeu.
  const day = computeStreak(habits, done, date)
  const { state, label, text } = summary(day, streak.history.get(date), editable)
  // Arquivados só aparecem nos dias em que estavam ativos.
  const listed = habits.filter((habit) => isActiveOn(habit, date) || active.includes(habit))

  return (
    <>
      <div className="lm-daysum">
        <Flame state={state} size={30} label={label} />
        <div>
          <p className="lm-daysum__t">{text}</p>
          {day.countedToday > 0 ? <p className="lm-daysum__s lm-num">{`${day.doneToday} de ${day.countedToday} ${day.countedToday === 1 ? 'hábito' : 'hábitos'}`}</p> : null}
        </div>
      </div>
      <PeriodNav
        label={title}
        prevLabel="Dia anterior"
        nextLabel="Próximo dia"
        prevDisabled={first === null || date <= first}
        nextDisabled={date >= today}
        onPrev={() => onDateChange(addDays(date, -1))}
        onNext={() => onDateChange(addDays(date, 1))}
      />
      {editable ? null : (
        <p className="lm-lockline">
          <Icon name="cadeado" size={15} />
          Dias anteriores a ontem ficam só para ver.
        </p>
      )}
      <div className="lm-list">
        {listed.map((habit) => {
          const exists = isActiveOn(habit, date)
          const marked = isDone(done, habit.id, date)
          return (
            <HabitRow
              key={habit.id}
              name={habit.name}
              icon={habit.icon as IconName}
              meta={exists ? (habit.targetText ?? undefined) : absence(habit, date)}
              state={!exists ? 'neutro' : marked ? 'feito' : 'pendente'}
              locked={!editable}
              onToggle={() => toggle(habit, date, !marked)}
            />
          )
        })}
      </div>
    </>
  )
}

function absence(habit: HabitRecord, date: CalendarDate): string {
  const first = firstDay([habit])
  return first === null || date < first ? 'Ainda não existia' : 'Arquivado neste dia'
}

function heading(date: CalendarDate, today: CalendarDate): { title: string; subtitle: string } {
  if (date === today) return { title: 'Hoje', subtitle: dayTitle(date) }
  if (date === addDays(today, -1)) return { title: 'Ontem', subtitle: dayTitle(date) }
  const weekday = dayTitle(date).split(',')[0]
  return { title: dayAndMonth(date), subtitle: dayOfWeek(date) <= 5 ? `${weekday}-feira` : weekday }
}

/** O resumo do dia. Os nomes padrão da chama falam de hoje e de ontem; aqui o dia pode ser qualquer um. */
function summary(day: StreakResult, status: DayStatus | undefined, editable: boolean): { state: FireState; label: string; text: string } {
  if (day.countedToday === 0) return { state: 'pendente', label: 'Fogo neutro', text: 'Este dia não conta para o fogo' }
  if (day.todayLit) return { state: 'aceso', label: 'Fogo aceso', text: 'Dia aceso' }
  const text = editable ? missingText(day.missingToLight) : 'Dia não acendeu'
  if (status === 'frozen') return { state: 'brasa', label: 'Fogo em brasa', text }
  if (status === 'out') return { state: 'apagado', label: 'Fogo apagado', text }
  return { state: 'pendente', label: 'Fogo ainda não aceso', text }
}

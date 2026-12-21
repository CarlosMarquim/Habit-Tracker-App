import { useState } from 'react'
import { dayOfWeek, monthDays, type CalendarDate } from '../domain/dates'
import { dayAndMonth, periodTitle } from '../domain/format'
import { cx } from './classes'
import { PeriodNav } from './PeriodNav'

export interface CalendarProps {
  value?: CalendarDate | null
  today: CalendarDate
  min?: CalendarDate
  onChange?: (date: CalendarDate) => void
  className?: string
}

const WEEKDAY_LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

/** Um mês por vez, começando na segunda. */
export function Calendar({ value, today, min, onChange, className }: CalendarProps) {
  const start = value ?? today
  const [shown, setShown] = useState({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) })
  // Se o valor muda de fora, o mês mostrado acompanha (ajuste durante a renderização, sem efeito)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value) setShown({ year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) })
  }
  const days = monthDays(shown.year, shown.month)
  const blanks = dayOfWeek(days[0]) - 1

  function move(delta: number) {
    const d = new Date(Date.UTC(shown.year, shown.month - 1 + delta, 1))
    setShown({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 })
  }

  const monthKey = `${shown.year}-${String(shown.month).padStart(2, '0')}`
  return (
    <div className={cx('lm-root lm-cal', className)}>
      <PeriodNav label={periodTitle('month', monthKey, today)} prevLabel="Mês anterior" nextLabel="Próximo mês" onPrev={() => move(-1)} onNext={() => move(1)} />
      <div className="lm-cal__grid">
        {WEEKDAY_LETTERS.map((letter, i) => (
          <span key={i} className="lm-cal__wd" aria-hidden="true">{letter}</span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((date) => {
          const on = date === value
          return (
            <button
              key={date}
              type="button"
              className={cx('lm-cal__day', on && 'lm-cal__day--on', date === today && 'lm-cal__day--today')}
              disabled={min ? date < min : false}
              aria-pressed={on}
              aria-current={date === today ? 'date' : undefined}
              aria-label={dayAndMonth(date)}
              onClick={() => onChange?.(date)}
            >
              {Number(date.slice(8))}
            </button>
          )
        })}
      </div>
    </div>
  )
}

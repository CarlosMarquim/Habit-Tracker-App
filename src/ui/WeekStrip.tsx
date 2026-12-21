import { cx } from './classes'

export interface WeekStripProps {
  days: { date: string; weekday: string; day: number }[]
  /** O dia escolhido. */
  value: string
  today?: string
  onChange?: (date: string) => void
  className?: string
}

/** Os sete dias da semana, lado a lado. */
export function WeekStrip({ days, value, today, onChange, className }: WeekStripProps) {
  return (
    <div className={cx('lm-root lm-week', className)} role="group" aria-label="Dias da semana">
      {days.map(({ date, weekday, day }) => (
        <button
          key={date}
          type="button"
          className={cx('lm-week__day', date === today && 'lm-week__day--today', date === value && 'lm-week__day--on')}
          aria-label={`${weekday} ${day}${date === today ? ', hoje' : ''}`}
          aria-pressed={date === value}
          aria-current={date === today ? 'date' : undefined}
          onClick={() => onChange?.(date)}
        >
          <small>{weekday}</small>
          <b className="lm-num">{day}</b>
        </button>
      ))}
    </div>
  )
}

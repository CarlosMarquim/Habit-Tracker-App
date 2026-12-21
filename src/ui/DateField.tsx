import { useState } from 'react'
import { addDays, type CalendarDate } from '../domain/dates'
import { dayAndMonth } from '../domain/format'
import { nextMonday } from '../domain/tasks'
import { Calendar } from './Calendar'
import { cx } from './classes'

export interface DateFieldProps {
  value: CalendarDate | null
  today: CalendarDate
  /** Devolve a data escolhida, ou null quando a pessoa tira o prazo. */
  onChange?: (date: CalendarDate | null) => void
  label?: string
  disabled?: boolean
  open?: boolean
  className?: string
}

/** Prazo com atalhos. Tocar no atalho já escolhido tira o prazo. */
export function DateField({ value, today, onChange, label = 'Prazo', disabled, open: startOpen, className }: DateFieldProps) {
  const [open, setOpen] = useState(!!startOpen)
  const shortcuts: { label: string; date: CalendarDate }[] = [
    { label: 'Hoje', date: today },
    { label: 'Amanhã', date: addDays(today, 1) },
    { label: 'Semana que vem', date: nextMonday(today) },
  ]
  const matched = shortcuts.find((s) => s.date === value)
  const customDate = value !== null && !matched ? value : null

  return (
    <div className={cx('lm-root lm-date', className)} role="group" aria-label={label}>
      <span className="lm-field__label">{label}</span>
      <div className="lm-chips lm-chips--start">
        {shortcuts.map((s) => {
          const on = matched?.label === s.label
          return (
            <button
              key={s.label}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              className={cx('lm-chipbtn', on && 'lm-chipbtn--on')}
              onClick={() => {
                setOpen(false)
                onChange?.(on ? null : s.date)
              }}
            >
              {s.label}
            </button>
          )
        })}
        <button type="button" aria-pressed={customDate !== null} aria-expanded={open} disabled={disabled} className={cx('lm-chipbtn', customDate !== null && 'lm-chipbtn--on')} onClick={() => setOpen(!open)}>
          {customDate ? dayAndMonth(customDate) : 'Escolher dia'}
        </button>
      </div>
      {open && !disabled ? (
        <Calendar
          value={value}
          today={today}
          min={today}
          onChange={(date) => {
            setOpen(false)
            onChange?.(date === value ? null : date)
          }}
        />
      ) : null}
    </div>
  )
}

import { cx } from './classes'
import { HabitCheck, type HabitState } from './HabitCheck'
import { Icon, type IconName } from './Icon'

export interface HabitRowProps {
  name: string
  icon: IconName
  meta?: string
  /** Total do mês: dias feitos sobre dias que contaram. */
  month?: { done: number; counted: number }
  state?: HabitState
  locked?: boolean
  onToggle?: () => void
  className?: string
}

export function HabitRow({ name, icon, meta, month, state = 'pendente', locked, onToggle, className }: HabitRowProps) {
  return (
    <div className={cx('lm-root lm-row', `lm-row--${state}`, className)}>
      <span className="lm-row__icon" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <div className="lm-row__body wrap-anywhere">
        <p className="lm-row__name">{name}</p>
        {meta ? <p className="lm-row__meta">{meta}</p> : null}
      </div>
      {month ? (
        <span className="lm-row__month relative">
          <span aria-hidden="true">{`${month.done}/${month.counted}`}</span>
          <span className="sr-only">{`${month.done} de ${month.counted} dias no mês`}</span>
        </span>
      ) : null}
      <HabitCheck label={name} state={state} locked={locked} onToggle={onToggle} />
    </div>
  )
}

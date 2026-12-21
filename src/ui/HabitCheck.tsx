import { cx } from './classes'
import { Icon } from './Icon'

export type HabitState = 'pendente' | 'feito' | 'neutro'

export interface HabitCheckProps {
  label: string
  state?: HabitState
  /** Só leitura: o dia já não pode ser mudado. */
  locked?: boolean
  onToggle?: () => void
  className?: string
}

/** O círculo de marcar um hábito. Neutro: o hábito não estava ativo no dia. */
export function HabitCheck({ label, state = 'pendente', locked, onToggle, className }: HabitCheckProps) {
  const neutral = state === 'neutro'
  const readOnly = locked || neutral
  let status = 'pendente'
  if (neutral) status = 'não estava ativo neste dia'
  else if (state === 'feito') status = locked ? 'feito, só leitura' : 'feito'
  else if (locked) status = 'não feito, só leitura'
  return (
    <button
      type="button"
      role="checkbox"
      className={cx('lm-check', `lm-check--${state}`, readOnly && 'lm-check--locked', className)}
      aria-checked={state === 'feito'}
      aria-disabled={readOnly || undefined}
      aria-label={`${label}: ${status}`}
      onClick={readOnly ? undefined : onToggle}
    >
      <span className="lm-check__dot">{state === 'feito' ? <Icon name="check" size={18} strokeWidth={2.6} /> : null}</span>
    </button>
  )
}

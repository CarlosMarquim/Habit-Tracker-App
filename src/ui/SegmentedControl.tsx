import { cx } from './classes'
import { moveWithArrows } from './arrowKeys'

export interface SegmentedControlProps {
  options: { value: string; label: string }[]
  value: string
  onChange?: (value: string) => void
  label: string
  disabled?: boolean
  className?: string
}

/** Padrão radiogroup: setas movem e escolhem. */
export function SegmentedControl({ options, value, onChange, label, disabled, className }: SegmentedControlProps) {
  const current = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className={cx('lm-root lm-seg', className)} role="radiogroup" aria-label={label}>
      {options.map((option, i) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={i === current}
          tabIndex={i === current ? 0 : -1}
          disabled={disabled}
          className="lm-seg__opt"
          onClick={() => onChange?.(option.value)}
          onKeyDown={(e) => moveWithArrows(e, i, options.length, (next) => onChange?.(options[next].value))}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

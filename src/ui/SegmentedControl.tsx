import { cx } from './classes'
import { moveWithArrows } from './arrowKeys'

export interface SegmentedControlProps {
  options: { value: string; label: string }[]
  value: string
  onChange?: (value: string) => void
  label: string
  /** `id` do texto que explica ou aponta um erro. */
  describedBy?: string
  disabled?: boolean
  className?: string
}

/** Padrão radiogroup: setas movem e escolhem. */
export function SegmentedControl({ options, value, onChange, label, describedBy, disabled, className }: SegmentedControlProps) {
  const selected = options.findIndex((o) => o.value === value)
  const tabbable = Math.max(0, selected) // sem seleção, a primeira ainda pode ser alcançada pelo Tab
  return (
    <div className={cx('lm-root lm-seg', className)} role="radiogroup" aria-label={label} aria-describedby={describedBy}>
      {options.map((option, i) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={i === selected}
          tabIndex={i === tabbable ? 0 : -1}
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

import { cx } from './classes'
import { moveWithArrows } from './arrowKeys'
import { CATEGORY_OPTIONS } from './categoryColors'
import { Icon } from './Icon'

export type CategoryColor = 'ardosia' | 'musgo' | 'areia' | 'argila' | 'nevoa' | 'aco'

export interface ColorSwatchesProps {
  value: CategoryColor
  onChange?: (value: CategoryColor) => void
  label?: string
  className?: string
}

export function ColorSwatches({ value, onChange, label = 'Cor', className }: ColorSwatchesProps) {
  const current = Math.max(0, CATEGORY_OPTIONS.findIndex((c) => c.value === value))
  return (
    <div className={cx('lm-root lm-swatches', className)} role="radiogroup" aria-label={label}>
      {CATEGORY_OPTIONS.map((color, i) => (
        <button
          key={color.value}
          type="button"
          role="radio"
          aria-checked={color.value === value}
          tabIndex={i === current ? 0 : -1}
          className="lm-swatches__opt"
          onClick={() => onChange?.(color.value)}
          onKeyDown={(e) => moveWithArrows(e, i, CATEGORY_OPTIONS.length, (next) => onChange?.(CATEGORY_OPTIONS[next].value))}
        >
          <span style={{ background: `var(--cat-${color.value})` }}>{color.value === value ? <Icon name="check" size={16} strokeWidth={2.8} /> : null}</span>
          <small>{color.label}</small>
        </button>
      ))}
    </div>
  )
}

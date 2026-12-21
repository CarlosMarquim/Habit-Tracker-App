import { cx } from './classes'
import { moveWithArrows } from './arrowKeys'
import { HABIT_ICONS } from './habitIcons'
import { Icon, type IconName } from './Icon'

export interface IconPickerProps {
  value: IconName
  onChange?: (icon: IconName) => void
  icons?: IconName[]
  label?: string
  disabled?: boolean
  className?: string
}

export function IconPicker({ value, onChange, icons = HABIT_ICONS, label = 'Ícone', disabled, className }: IconPickerProps) {
  const current = Math.max(0, icons.indexOf(value))
  return (
    <div className={cx('lm-root lm-icons', className)} role="radiogroup" aria-label={label}>
      {icons.map((name, i) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={name === value}
          aria-label={`Ícone ${name}`}
          tabIndex={i === current ? 0 : -1}
          disabled={disabled}
          className="lm-icons__opt"
          onClick={() => onChange?.(name)}
          onKeyDown={(e) => moveWithArrows(e, i, icons.length, (next) => onChange?.(icons[next]))}
        >
          <Icon name={name} size={24} />
        </button>
      ))}
    </div>
  )
}

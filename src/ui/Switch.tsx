import { cx } from './classes'

export interface SwitchProps {
  label: string
  checked: boolean
  disabled?: boolean
  onChange?: (checked: boolean) => void
  className?: string
}

export function Switch({ label, checked, disabled, onChange, className }: SwitchProps) {
  return (
    <label className={cx('lm-root lm-switch', disabled && 'lm-switch--disabled', className)}>
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="lm-switch__track" onClick={() => onChange?.(!checked)}>
        <span />
      </button>
    </label>
  )
}

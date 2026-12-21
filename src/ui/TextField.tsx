import { useId, type HTMLAttributes } from 'react'
import { cx } from './classes'

export interface TextFieldProps {
  label: string
  value?: string
  defaultValue?: string
  placeholder?: string
  hint?: string
  error?: string
  disabled?: boolean
  type?: 'text' | 'email' | 'number' | 'time'
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete?: string
  autoFocus?: boolean
  maxLength?: number
  onChange?: (value: string) => void
  className?: string
}

/** O CSS do Lume põe 17px no campo (>= 16px), então o iPhone não dá zoom. */
export function TextField({ label, value, defaultValue, placeholder, hint, error, disabled, type = 'text', inputMode, autoComplete, autoFocus, maxLength, onChange, className }: TextFieldProps) {
  const id = useId()
  const message = error || hint
  return (
    <div className={cx('lm-root lm-field', error && 'lm-field--error', disabled && 'lm-field--disabled', className)}>
      <label className="lm-field__label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="lm-input"
        type={type}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}m` : undefined}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
      {message ? (
        <p id={`${id}m`} className="lm-field__msg" role={error ? 'alert' : undefined}>{message}</p>
      ) : null}
    </div>
  )
}

import type { ReactNode } from 'react'
import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  icon?: IconName
  loading?: boolean
  loadingLabel?: string
  fullWidth?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', icon, loading, loadingLabel, fullWidth, disabled, type = 'button', onClick, className, children }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('lm-btn', `lm-btn--${variant}`, size !== 'md' && `lm-btn--${size}`, fullWidth && 'lm-btn--full', className)}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="lm-spin" aria-hidden="true" /> : icon ? <Icon name={icon} size={20} /> : null}
      {loading ? (loadingLabel ?? 'Salvando...') : children}
    </button>
  )
}

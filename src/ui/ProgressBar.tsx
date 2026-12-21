import type { ReactNode } from 'react'
import { cx } from './classes'

export interface ProgressBarProps {
  value: number
  max?: number
  label?: string
  /** Nome acessível, quando o título já está escrito fora da barra e `label` o repetiria. */
  name?: string
  /** O valor como se lê ('9 / 15 h'), para o leitor de tela não dizer só uma porcentagem. */
  valueText?: string
  size?: 'md' | 'lg'
  showValue?: boolean
  format?: (value: number, max: number) => ReactNode
  className?: string
}

export function ProgressBar({ value, max = 100, label, name, valueText, size = 'md', showValue = true, format, className }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100
  const current = Math.max(0, Math.min(value || 0, safeMax))
  const percent = Math.round((current / safeMax) * 100)
  const text = format ? format(current, safeMax) : `${current} de ${safeMax}`
  return (
    <div className={cx('lm-root lm-prog', size === 'lg' && 'lm-prog--lg', className)}>
      {label || showValue ? (
        <div className="lm-prog__top">
          {label ? <span className="lm-prog__label">{label}</span> : <span />}
          {showValue ? <span className="lm-prog__val">{text}</span> : null}
        </div>
      ) : null}
      <div className="lm-prog__track" role="progressbar" aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={current} aria-valuetext={valueText} aria-label={name ?? label ?? 'Progresso'}>
        <div className={cx('lm-prog__bar', current === 0 && 'lm-prog__bar--zero')} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

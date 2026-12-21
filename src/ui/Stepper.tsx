import { useState } from 'react'
import { formatNumber, parseNumber } from '../domain/format'
import { cx } from './classes'
import { Icon } from './Icon'

export interface StepperProps {
  value: number
  onChange?: (value: number) => void
  unit?: string
  label?: string
  step?: number
  min?: number
  max?: number
  quickSteps?: number[]
  note?: string
  disabled?: boolean
  className?: string
}

const round = (n: number) => Math.round(n * 100) / 100

export function Stepper({ value, onChange, unit, label = 'Valor', step = 1, min = 0, max = Infinity, quickSteps, note, disabled, className }: StepperProps) {
  // Enquanto a pessoa digita, guardamos o texto como ela escreveu ("7," por exemplo)
  const [draft, setDraft] = useState<string | null>(null)
  // Botões limpam o texto digitado (no iPhone eles não tiram o foco do campo)
  const set = (n: number) => {
    setDraft(null)
    onChange?.(Math.max(min, Math.min(max, round(n))))
  }

  function typed(text: string) {
    const clean = text.replace(/[^\d.,]/g, '')
    const n = parseNumber(clean)
    if (n === null) {
      setDraft(clean)
      return
    }
    // Número válido: se foi limitado a min/max, o campo já mostra o valor limitado; senão segue o texto
    const clamped = Math.max(min, Math.min(max, round(n)))
    setDraft(clamped === n ? clean : null)
    onChange?.(clamped)
  }

  function stepButton(dir: -1 | 1) {
    const off = disabled || (dir < 0 ? value <= min : value >= max)
    return (
      <button type="button" className="lm-dur__btn" disabled={off} aria-label={`${dir < 0 ? 'Menos' : 'Mais'} ${formatNumber(step)}`} onClick={() => set(value + dir * step)}>
        <Icon name={dir < 0 ? 'menos' : 'mais'} size={22} strokeWidth={2.2} />
      </button>
    )
  }

  return (
    <div className={cx('lm-root lm-stepper', className)}>
      <div className="lm-dur">
        {stepButton(-1)}
        <div className="lm-dur__val">
          <input
            className="lm-stepper__input lm-num"
            inputMode="decimal"
            aria-label={label}
            value={draft ?? formatNumber(value)}
            disabled={disabled}
            onChange={(e) => typed(e.target.value)}
            onBlur={() => setDraft(null)}
          />
          {unit ? <small>{unit}</small> : null}
        </div>
        {stepButton(1)}
      </div>
      {quickSteps ? (
        <div className="lm-chips">
          {quickSteps.map((q) => (
            <button key={q} type="button" className="lm-chipbtn" disabled={disabled} onClick={() => set(value + q)}>
              +{formatNumber(q)}
            </button>
          ))}
        </div>
      ) : null}
      {note ? <p className="lm-sheet__note">{note}</p> : null}
    </div>
  )
}

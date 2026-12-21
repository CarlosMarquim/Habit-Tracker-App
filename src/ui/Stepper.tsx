import { useId, useState } from 'react'
import { formatNumber, parseNumber } from '../domain/format'
import { cx } from './classes'
import { Icon } from './Icon'

export interface StepperProps {
  /** `null`: o campo está vazio ou com um texto que não é número. */
  value: number | null
  onChange?: (value: number | null) => void
  unit?: string
  label?: string
  step?: number
  min?: number
  max?: number
  quickSteps?: number[]
  note?: string
  error?: string
  disabled?: boolean
  className?: string
}

const round = (n: number) => Math.round(n * 100) / 100

export function Stepper({ value, onChange, unit, label = 'Valor', step = 1, min = 0, max = Infinity, quickSteps, note, error, disabled, className }: StepperProps) {
  const errorId = useId()
  // Enquanto a pessoa digita, guardamos o texto como ela escreveu ("7," por exemplo)
  const [draft, setDraft] = useState<string | null>(null)
  // Botões limpam o texto digitado (no iPhone eles não tiram o foco do campo)
  const set = (n: number) => {
    setDraft(null)
    onChange?.(Math.max(min, Math.min(max, round(n))))
  }

  /** Uma vírgula no fim é de quem ainda está digitando. */
  const read = (text: string) => parseNumber(text.replace(/[.,]$/, ''))

  function typed(text: string) {
    const clean = text.replace(/[^\d.,]/g, '')
    const n = read(clean)
    // Número válido: se foi limitado a min/max, o campo já mostra o valor limitado; senão segue o texto
    const next = n === null ? null : Math.max(min, Math.min(max, round(n)))
    setDraft(next === n ? clean : null)
    onChange?.(next)
  }

  // O texto digitado só vale enquanto ainda diz o mesmo que `value`, que pode mudar por fora
  const shown = draft !== null && read(draft) === value ? draft : value === null ? '' : formatNumber(value)
  /** De onde partem os botões. */
  const current = value ?? 0

  function stepButton(dir: -1 | 1) {
    const off = disabled || (dir < 0 ? current <= min : current >= max)
    return (
      <button type="button" className="lm-dur__btn" disabled={off} aria-label={`${dir < 0 ? 'Menos' : 'Mais'} ${formatNumber(step)}`} onClick={() => set(current + dir * step)}>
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
            value={shown}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => typed(e.target.value)}
            onBlur={() => value !== null && setDraft(null)}
          />
          {unit ? <small>{unit}</small> : null}
        </div>
        {stepButton(1)}
      </div>
      {error ? <p id={errorId} role="alert" className="m-0 text-center text-footnote font-medium text-label">{error}</p> : null}
      {quickSteps ? (
        <div className="lm-chips">
          {quickSteps.map((q) => (
            <button key={q} type="button" className="lm-chipbtn" disabled={disabled} onClick={() => set(current + q)}>
              +{formatNumber(q)}
            </button>
          ))}
        </div>
      ) : null}
      {note ? <p className="lm-sheet__note">{note}</p> : null}
    </div>
  )
}

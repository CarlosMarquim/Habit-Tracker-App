import { useEffect, useRef, useState } from 'react'
import { cx } from './classes'

export interface CodeInputProps {
  length?: number
  value?: string
  onChange?: (digits: string) => void
  /** Chamado uma vez por código completo; de novo só depois de o valor mudar. */
  onComplete?: (digits: string) => void
  status?: 'idle' | 'enviando' | 'erro'
  pasted?: boolean
  error?: string
  hint?: string
  autoFocus?: boolean
  label?: string
  className?: string
}

/** Um único input de verdade por baixo: colar e o preenchimento automático de SMS funcionam. */
export function CodeInput({ length = 6, value, onChange, onComplete, status = 'idle', pasted, error, hint, autoFocus, label, className }: CodeInputProps) {
  const [inner, setInner] = useState(value ?? '')
  const [focused, setFocused] = useState(!!autoFocus)
  const current = value != null && onChange ? value : inner
  const sending = status === 'enviando'
  // Último código avisado. Zera quando o status muda (ex.: enviando → erro): o mesmo código vale de novo.
  const lastCompleted = useRef<string | null>(null)
  useEffect(() => {
    lastCompleted.current = null
  }, [status])

  function set(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, length)
    setInner(digits)
    onChange?.(digits)
    if (digits.length < length) {
      lastCompleted.current = null
    } else if (digits !== lastCompleted.current) {
      lastCompleted.current = digits
      onComplete?.(digits)
    }
  }

  return (
    <div className={cx('lm-root lm-code', `lm-code--${status}`, pasted && 'lm-code--pasted', className)}>
      <div className="lm-code__wrap">
        <input
          className="lm-code__input"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={label ?? `Código de ${length} dígitos`}
          aria-invalid={status === 'erro' ? true : undefined}
          value={current}
          disabled={sending}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPaste={(e) => {
            e.preventDefault()
            set(e.clipboardData.getData('text'))
          }}
          onChange={(e) => set(e.target.value)}
        />
        <div className="lm-code__boxes" aria-hidden="true">
          {Array.from({ length }, (_, i) => (
            <span key={i} className={cx('lm-code__box', focused && !sending && i === Math.min(current.length, length - 1) && 'lm-code__box--cur')}>
              {current[i] ?? ''}
            </span>
          ))}
        </div>
      </div>
      <p className="lm-code__msg" role={status === 'erro' ? 'alert' : 'status'}>
        {status === 'erro' ? (
          (error ?? 'Código errado ou vencido. Peça outro.')
        ) : sending ? (
          <>
            <span className="lm-spin" aria-hidden="true" />
            Conferindo o código...
          </>
        ) : (
          (hint ?? '')
        )}
      </p>
    </div>
  )
}

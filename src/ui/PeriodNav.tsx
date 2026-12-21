import { cx } from './classes'
import { Icon } from './Icon'

export interface PeriodNavProps {
  label: string
  sub?: string
  prevLabel?: string
  nextLabel?: string
  prevDisabled?: boolean
  nextDisabled?: boolean
  onPrev?: () => void
  onNext?: () => void
  className?: string
}

export function PeriodNav({ label, sub, prevLabel = 'Anterior', nextLabel = 'Próximo', prevDisabled, nextDisabled, onPrev, onNext, className }: PeriodNavProps) {
  return (
    <div className={cx('lm-root lm-pnav', className)}>
      <button type="button" className="lm-pnav__btn" aria-label={prevLabel} onClick={onPrev} disabled={prevDisabled}>
        <Icon name="voltar" size={20} />
      </button>
      <div>
        <p className="lm-pnav__label" aria-live="polite">{label}</p>
        {sub ? <p className="lm-pnav__sub">{sub}</p> : null}
      </div>
      <button type="button" className="lm-pnav__btn" aria-label={nextLabel} onClick={onNext} disabled={nextDisabled}>
        <Icon name="seta" size={20} />
      </button>
    </div>
  )
}

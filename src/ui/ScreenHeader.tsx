import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface ScreenHeaderProps {
  title: string
  eyebrow?: string
  action?: { icon: IconName; label: string; onClick?: () => void }
  onBack?: () => void
  className?: string
}

export function ScreenHeader({ title, eyebrow, action, onBack, className }: ScreenHeaderProps) {
  return (
    <header className={cx('lm-root lm-head', className)}>
      {onBack ? (
        <button type="button" className="lm-head__btn" aria-label="Voltar" onClick={onBack}>
          <Icon name="voltar" size={20} />
        </button>
      ) : null}
      <div className="lm-head__text">
        {eyebrow ? <p>{eyebrow}</p> : null}
        <h1>{title}</h1>
      </div>
      {action ? (
        <button type="button" className="lm-head__btn" aria-label={action.label} onClick={action.onClick}>
          <Icon name={action.icon} size={22} />
        </button>
      ) : null}
    </header>
  )
}

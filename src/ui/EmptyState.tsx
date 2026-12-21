import { Button } from './Button'
import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface EmptyStateProps {
  icon: IconName
  text: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({ icon, text, actionLabel, onAction, className }: EmptyStateProps) {
  return (
    <div className={cx('lm-root lm-empty', className)}>
      <span className="lm-empty__icon" aria-hidden="true">
        <Icon name={icon} size={30} />
      </span>
      <p>{text}</p>
      {actionLabel ? <Button onClick={onAction}>{actionLabel}</Button> : null}
    </div>
  )
}

import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface ToastProps {
  message: string
  icon?: IconName
  onUndo?: () => void
  undoLabel?: string
  className?: string
}

export function Toast({ message, icon = 'check', onUndo, undoLabel = 'Desfazer', className }: ToastProps) {
  return (
    <div className={cx('lm-root lm-glass lm-toast', className)} role="status" aria-live="polite">
      <span className="lm-toast__icon" aria-hidden="true">
        <Icon name={icon} size={16} strokeWidth={2.4} />
      </span>
      <span className="lm-toast__msg">{message}</span>
      {onUndo ? (
        <button type="button" className="lm-toast__undo" onClick={onUndo}>
          {undoLabel}
        </button>
      ) : null}
    </div>
  )
}

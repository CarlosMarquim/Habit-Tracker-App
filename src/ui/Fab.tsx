import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface FabProps {
  accent?: boolean
  icon?: IconName
  label?: string
  onClick?: () => void
  className?: string
}

export function Fab({ accent, icon = 'mais', label = 'Anotar tarefa', onClick, className }: FabProps) {
  return (
    <button type="button" className={cx('lm-root lm-glass lm-fab', accent && 'lm-fab--accent', className)} aria-label={label} onClick={onClick}>
      <Icon name={icon} size={26} strokeWidth={2.2} />
    </button>
  )
}

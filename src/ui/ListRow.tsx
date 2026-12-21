import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface ListRowProps {
  title: string
  subtitle?: string
  icon?: IconName
  chevron?: boolean
  /** Ação ou valor à direita (botão, chave, texto). Nunca encolhe. */
  trailing?: ReactNode
  onClick?: () => void
  disabled?: boolean
  dragHandle?: boolean
  dragging?: boolean
  onMove?: (direction: -1 | 1) => void
  handleProps?: ButtonHTMLAttributes<HTMLButtonElement>
  className?: string
}

export function ListRow({ title, subtitle, icon, chevron, trailing, onClick, disabled, dragHandle, dragging, onMove, handleProps, className }: ListRowProps) {
  const content = (
    <>
      {icon ? (
        <span className="lm-item__icon" aria-hidden="true">
          <Icon name={icon} size={22} />
        </span>
      ) : null}
      <span className="lm-item__body">
        <span className="lm-item__title">{title}</span>
        {subtitle ? <span className="lm-item__sub">{subtitle}</span> : null}
      </span>
      {chevron ? (
        <span className="lm-item__chev" aria-hidden="true">
          <Icon name="seta" size={18} />
        </span>
      ) : null}
    </>
  )
  return (
    <div className={cx('lm-root lm-item', dragging && 'lm-item--drag', disabled && 'lm-item--disabled', className)}>
      {onClick ? (
        <button type="button" className="lm-item__main" onClick={onClick} disabled={disabled}>
          {content}
        </button>
      ) : (
        <div className="lm-item__main">{content}</div>
      )}
      {trailing ? <span className="lm-item__trailing">{trailing}</span> : null}
      {dragHandle ? (
        <button
          type="button"
          className="lm-item__handle"
          aria-label={`Reordenar ${title}. Setas movem a linha.`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              onMove?.(e.key === 'ArrowUp' ? -1 : 1)
            }
          }}
          {...handleProps}
        >
          <Icon name="arrastar" size={22} />
        </button>
      ) : null}
    </div>
  )
}

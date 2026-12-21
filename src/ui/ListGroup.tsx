import { useState, type ReactNode } from 'react'
import { cx } from './classes'
import { Icon } from './Icon'

export interface ListGroupProps {
  title?: string
  footer?: string
  collapsible?: boolean
  defaultOpen?: boolean
  className?: string
  children?: ReactNode
}

export function ListGroup({ title, footer, collapsible, defaultOpen = true, className, children }: ListGroupProps) {
  const [open, setOpen] = useState(defaultOpen)
  const head = title ? (
    collapsible ? (
      <button type="button" className="lm-group__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {title}
        <Icon name={open ? 'baixo' : 'seta'} size={18} />
      </button>
    ) : (
      <p className="lm-group__title">{title}</p>
    )
  ) : null
  return (
    <section className={cx('lm-root lm-group', className)}>
      {head}
      {!collapsible || open ? <div className="lm-list">{children}</div> : null}
      {footer ? <p className="lm-sheet__note">{footer}</p> : null}
    </section>
  )
}

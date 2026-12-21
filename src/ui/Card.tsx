import type { ReactNode } from 'react'
import { cx } from './classes'

export interface CardProps {
  eyebrow?: string
  glow?: boolean
  className?: string
  children?: ReactNode
}

export function Card({ eyebrow, glow, className, children }: CardProps) {
  return (
    <section className={cx('lm-root lm-card', glow && 'lm-card--glow', className)}>
      {eyebrow ? <p className="lm-card__eyebrow">{eyebrow}</p> : null}
      {children}
    </section>
  )
}

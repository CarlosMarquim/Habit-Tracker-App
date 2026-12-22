import type { ReactNode } from 'react'
import { cx } from './classes'
import { Icon, type IconName } from './Icon'

export interface BannerProps {
  icon: IconName
  children: ReactNode
  /** O aviso de que a tela só edita com internet: fundo de vidro. */
  needsInternet?: boolean
}

/** Faixa de aviso discreta, sem vermelho: faltar internet não é erro. */
export function Banner({ icon, children, needsInternet }: BannerProps) {
  return (
    <div className={cx('lm-banner', needsInternet && 'lm-banner--exige-internet')} role="status">
      <span className="lm-banner__icon"><Icon name={icon} size={18} /></span>
      <p className="m-0">{children}</p>
    </div>
  )
}

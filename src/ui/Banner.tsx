import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export interface BannerProps {
  icon: IconName
  children: ReactNode
}

/** Faixa de aviso discreta, sem vermelho: faltar internet não é erro. */
export function Banner({ icon, children }: BannerProps) {
  return (
    <div className={'lm-banner'} role="status">
      <span className="lm-banner__icon"><Icon name={icon} size={18} /></span>
      <p className="m-0">{children}</p>
    </div>
  )
}

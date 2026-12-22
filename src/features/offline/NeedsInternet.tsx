import { useOnline } from '../../offline/useOnline'
import { Icon } from '../../ui/Icon'

export interface NeedsInternetProps {
  text: string
  /** Dentro de uma folha: no fim do conteúdo dela. Nas telas, flutua acima da barra de abas. */
  inSheet?: boolean
}

/** Explica de antemão que a tela só edita com internet. Os botões continuam ativos: o toast explica ao tocar. */
export function NeedsInternet({ text, inSheet }: NeedsInternetProps) {
  const online = useOnline()
  if (online) return null
  const pill = (
    <div className="lm-glass lm-needs" role="alert">
      <span className="lm-needs__icon"><Icon name="semrede" size={20} /></span>
      <p className="m-0">{text}</p>
    </div>
  )
  return inSheet ? pill : <div className="app-needs">{pill}</div>
}

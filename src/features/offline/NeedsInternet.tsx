import { useOnline } from '../../offline/useOnline'
import { Banner } from '../../ui/Banner'

/** Explica de antemão que a tela só edita com internet. Os botões continuam ativos: o toast explica ao tocar. */
export function NeedsInternet({ text }: { text: string }) {
  const online = useOnline()
  if (online) return null
  return <Banner icon="semrede" needsInternet>{text}</Banner>
}

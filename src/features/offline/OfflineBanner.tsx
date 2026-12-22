import { useIsMutating } from '@tanstack/react-query'
import { useOnline } from '../../offline/useOnline'
import { Banner } from '../../ui/Banner'

/** No topo do Shell, só sem internet: quantas ações marcadas esperam para ser enviadas. */
export function OfflineBanner() {
  const online = useOnline()
  // Inclui as restauradas do aparelho: elas também têm `meta.offline`.
  const waiting = useIsMutating({ predicate: (mutation) => typeof mutation.options.meta?.offline === 'string' })
  if (online) return null
  return (
    <Banner icon="semrede">
      <b>Sem conexão</b>
      {waiting > 0 ? ` · ${waiting} ${waiting === 1 ? 'ação esperando' : 'ações esperando'} para enviar` : null}
    </Banner>
  )
}

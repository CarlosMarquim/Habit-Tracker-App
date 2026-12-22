import { onlineManager, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useToast } from '../app/useToast'
import { useToday } from '../app/useToday'
import { onLostAction } from './actions'
import { prefetchAhead } from './prefetch'
import { sendThenRefresh } from './sync'

/** O tempo em que o aviso fica na tela: as ações perdidas nesse intervalo entram no mesmo aviso. */
const LOST_WINDOW_MS = 8_000

const lostText = (count: number) =>
  count === 1 ? 'Uma ação feita sem internet não pôde ser salva.' : `${count} ações feitas sem internet não puderam ser salvas.`

/**
 * Quando a rede volta, envia a fila e só depois relê. Avisa das ações feitas sem internet que o banco
 * recusou, e lê adiantado a semana que vem ao abrir e a cada dia.
 */
export function OfflineSync(): null {
  const queryClient = useQueryClient()
  const toast = useToast()
  const today = useToday()
  const latestToday = useRef(today)

  useEffect(() => {
    latestToday.current = today
    prefetchAhead(queryClient, today)
  }, [queryClient, today])

  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (!online) return
        // Aberto sem rede, a semana que vem ainda não foi lida.
        void sendThenRefresh(queryClient).then(() => prefetchAhead(queryClient, latestToday.current))
      }),
    [queryClient],
  )

  useEffect(() => {
    let lost = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = onLostAction(() => {
      lost += 1
      toast.show({ message: lostText(lost), icon: 'fechar' })
      clearTimeout(timer)
      timer = setTimeout(() => (lost = 0), LOST_WINDOW_MS)
    })
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [toast])

  return null
}

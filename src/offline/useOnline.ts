import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

/** Se há internet, como o TanStack Query a enxerga (o mesmo que pausa e retoma as consultas e a fila). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
    () => true,
  )
}

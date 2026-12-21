import { useRef } from 'react'

/**
 * O Radix só devolve o foco a um Trigger. Aqui a folha abre por estado, então guardamos
 * quem tinha o foco ao abrir e devolvemos o foco a ele ao fechar.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null)
  return {
    remember() {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    },
    restore(event: Event) {
      event.preventDefault()
      opener.current?.focus()
      opener.current = null
    },
  }
}

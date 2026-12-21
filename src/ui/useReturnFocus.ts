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
      const target = opener.current
      target?.focus()
      // Quem abriu foi desligado (ex.: "Apagando..."): o foco fica na folha em volta dele.
      if (target && document.activeElement !== target) target.closest<HTMLElement>('[role="dialog"]')?.focus()
      opener.current = null
    },
  }
}

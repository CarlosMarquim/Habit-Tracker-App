import type { KeyboardEvent } from 'react'

/**
 * Padrão radiogroup: setas movem e escolhem (dando a volta nas pontas).
 * Chama `pick` com o novo índice e leva o foco para o irmão escolhido.
 */
export function moveWithArrows(e: KeyboardEvent<HTMLElement>, index: number, count: number, pick: (next: number) => void) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  e.preventDefault()
  const next = (index + step + count) % count
  pick(next)
  const sibling = e.currentTarget.parentElement?.children[next]
  if (sibling instanceof HTMLElement) sibling.focus()
}

import { useLayoutEffect } from 'react'

const TOP = '--visible-top'
const BOTTOM = '--visible-bottom'

/**
 * Enquanto `active`, publica no <html> quanto da página está coberto em cima e embaixo. No iPhone o
 * teclado não encolhe a página: sem isto ele cobre o que está preso embaixo. O CSS da folha e do aviso
 * usa essas medidas.
 */
export function useVisibleViewport(active: boolean): void {
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) return
    const { style } = document.documentElement
    function update() {
      const { height, offsetTop, scale } = viewport!
      const zoomed = scale > 1.01 // ampliar com os dedos também encolhe a parte visível
      const top = zoomed ? 0 : Math.max(0, offsetTop)
      const bottom = zoomed ? 0 : Math.max(0, window.innerHeight - height - offsetTop)
      style.setProperty(TOP, `${top}px`)
      style.setProperty(BOTTOM, `${bottom}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      style.removeProperty(TOP)
      style.removeProperty(BOTTOM)
    }
  }, [active])
}

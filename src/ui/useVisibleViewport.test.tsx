// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

/** O que o navegador informa: a parte da página que aparece acima do teclado. */
class FakeViewport extends EventTarget {
  height = 844
  offsetTop = 0
  scale = 1
  change(next: Partial<Pick<FakeViewport, 'height' | 'offsetTop' | 'scale'>>, event = 'resize') {
    Object.assign(this, next)
    act(() => void this.dispatchEvent(new Event(event)))
  }
}

let viewport: FakeViewport
beforeEach(() => {
  viewport = new FakeViewport()
  vi.stubGlobal('innerHeight', 844)
  vi.stubGlobal('visualViewport', viewport)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const folha = (open: boolean) => <Sheet title="Nova tarefa" open={open} onClose={() => {}}>x</Sheet>
const medida = (name: string) => document.documentElement.style.getPropertyValue(name)
const medidas = () => [medida('--visible-top'), medida('--visible-bottom')]

it('com o teclado aberto, a folha usa só a parte visível, e acompanha a rolagem', () => {
  render(folha(true))
  expect(medidas()).toEqual(['0px', '0px'])
  viewport.change({ height: 554 })
  expect(medidas()).toEqual(['0px', '290px'])
  viewport.change({ offsetTop: 100 }, 'scroll')
  expect(medidas()).toEqual(['100px', '190px'])
  viewport.change({ height: 844, offsetTop: 0 })
  expect(medidas()).toEqual(['0px', '0px'])
})

it('já abre no lugar certo se o teclado estava aberto', () => {
  viewport.height = 554
  render(folha(true))
  expect(medida('--visible-bottom')).toBe('290px')
})

it('nunca fica negativo, e o zoom com os dedos não conta como teclado', () => {
  render(folha(true))
  viewport.change({ height: 900, offsetTop: -20 })
  expect(medidas()).toEqual(['0px', '0px'])
  viewport.change({ height: 422, offsetTop: 200, scale: 2 })
  expect(medidas()).toEqual(['0px', '0px'])
})

it('ao fechar, para de escutar e limpa as medidas', () => {
  const remove = vi.spyOn(viewport, 'removeEventListener')
  const { rerender } = render(folha(true))
  viewport.change({ height: 554 })
  rerender(folha(false))
  expect(medidas()).toEqual(['', ''])
  expect(remove.mock.calls.map(([type]) => type).sort()).toEqual(['resize', 'scroll'])
  viewport.change({ height: 400 })
  expect(medidas()).toEqual(['', ''])
})

it('sem visualViewport nada muda', () => {
  vi.stubGlobal('visualViewport', undefined)
  render(folha(true))
  expect(medidas()).toEqual(['', ''])
})

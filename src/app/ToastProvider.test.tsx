// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderApp } from '../test/render'
import { useToast } from './useToast'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function Tela({ onUndo }: { onUndo?: () => void }) {
  const toast = useToast()
  return (
    <>
      <button onClick={() => toast.show({ message: 'Primeiro' })}>Um</button>
      <button onClick={() => toast.show({ message: 'Segundo', onUndo })}>Dois</button>
    </>
  )
}
const tocar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('o aviso some depois de 8 s', () => {
  renderApp(<Tela />)
  tocar('Um')
  act(() => vi.advanceTimersByTime(7_999))
  expect(screen.getByRole('status')).toHaveTextContent('Primeiro')
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('status')).toBeNull()
})

it('um aviso novo troca o anterior e conta 8 s de novo', () => {
  renderApp(<Tela />)
  tocar('Um')
  act(() => vi.advanceTimersByTime(6_000))
  tocar('Dois')
  expect(screen.getByRole('status')).toHaveTextContent('Segundo')
  act(() => vi.advanceTimersByTime(6_000))
  expect(screen.getByRole('status')).toHaveTextContent('Segundo')
  act(() => vi.advanceTimersByTime(2_000))
  expect(screen.queryByRole('status')).toBeNull()
})

it('Desfazer chama onUndo uma vez e fecha o aviso', () => {
  const onUndo = vi.fn()
  renderApp(<Tela onUndo={onUndo} />)
  tocar('Dois')
  tocar('Desfazer')
  expect(onUndo).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('status')).toBeNull()
})

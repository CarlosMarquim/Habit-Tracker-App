// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderApp } from '../test/render'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Sheet } from '../ui/Sheet'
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

function ComFolha({ onUndo, onClose, pergunta }: { onUndo: () => void; onClose: () => void; pergunta: boolean }) {
  const toast = useToast()
  const [aberta, setAberta] = useState(false)
  return (
    <>
      <button onClick={() => { toast.show({ message: 'Tarefa concluída.', onUndo }); setAberta(true) }}>Avisar</button>
      <Sheet title="Folha" open={aberta} onClose={onClose}>
        <input aria-label="Título" />
      </Sheet>
      <ConfirmDialog open={aberta && pergunta} title="Apagar?" text="x" confirmLabel="Apagar" onCancel={onClose} />
    </>
  )
}

it.each([
  ['uma folha', false],
  ['um diálogo sobre a folha', true],
])('com %s, Desfazer continua tocável, acessível e não fecha nada', async (_nome, pergunta) => {
  vi.useRealTimers()
  const onUndo = vi.fn()
  const onClose = vi.fn()
  renderApp(<ComFolha onUndo={onUndo} onClose={onClose} pergunta={pergunta} />)
  await userEvent.click(screen.getByRole('button', { name: 'Avisar' }))
  const foco = document.activeElement
  // getByRole não acha o que o Radix escondeu do leitor de tela; o clique falha com pointer-events: none
  await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
  expect(onUndo).toHaveBeenCalledTimes(1)
  await new Promise((resolve) => setTimeout(resolve, 20)) // o Radix pode decidir depois do clique
  expect(onClose).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(foco)
})

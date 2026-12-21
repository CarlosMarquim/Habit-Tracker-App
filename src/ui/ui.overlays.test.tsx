// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { Sheet } from './Sheet'
import { Toast } from './Toast'

describe('Sheet', () => {
  function Exemplo() {
    const [aberta, setAberta] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setAberta(true)}>Abrir</button>
        <Sheet title="Editar tarefa" open={aberta} onClose={() => setAberta(false)}>
          <input aria-label="Título" />
        </Sheet>
      </>
    )
  }

  it('prende o foco, fecha com Esc e devolve o foco a quem abriu', async () => {
    const user = userEvent.setup()
    render(<Exemplo />)
    const abrir = screen.getByRole('button', { name: 'Abrir' })
    await user.click(abrir)

    const folha = screen.getByRole('dialog', { name: 'Editar tarefa' })
    expect(folha).toContainElement(document.activeElement as HTMLElement)
    for (let i = 0; i < 5; i++) {
      await user.tab() // Tab dá voltas sem sair da folha
      expect(folha).toContainElement(document.activeElement as HTMLElement)
    }

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(abrir).toHaveFocus()
  })

  it('mostra o subtítulo como descrição e tem botão Fechar visível', async () => {
    const onClose = vi.fn()
    render(<Sheet title="Dia" subtitle="Sexta, 18" open onClose={onClose}>x</Sheet>)
    expect(screen.getByRole('dialog', { name: 'Dia', description: 'Sexta, 18' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('não avisa de descrição ausente quando não há subtítulo', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<Sheet title="Sem subtítulo" open onClose={() => {}}>x</Sheet>)
    expect(aviso).not.toHaveBeenCalled()
    expect(erro).not.toHaveBeenCalled()
    aviso.mockRestore()
    erro.mockRestore()
  })
})

describe('Sheet com Salvar no topo', () => {
  const folha = (onSubmit: () => void, saveDisabled = false) => (
    <Sheet title="Editar tarefa" open onClose={() => {}} saveForm="editar" saveDisabled={saveDisabled}>
      <form id="editar" onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
        <input aria-label="Título" disabled={saveDisabled} />
      </form>
    </Sheet>
  )

  it('Salvar envia o formulário e quem fecha é Cancelar', async () => {
    const onSubmit = vi.fn()
    render(folha(onSubmit))
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('desligado não envia, e o foco que estava num campo desligado continua na folha', async () => {
    const onSubmit = vi.fn()
    const { rerender } = render(folha(onSubmit))
    screen.getByRole('textbox').focus()
    rerender(folha(onSubmit, true))
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toHaveFocus()
  })
})

describe('ConfirmDialog', () => {
  it('abre com o foco em Cancelar e só confirma no botão', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog title="Apagar tarefa?" text="Não dá para desfazer." confirmLabel="Apagar" onConfirm={onConfirm} onCancel={onCancel} open />,
    )
    const dialogo = screen.getByRole('alertdialog', { name: 'Apagar tarefa?', description: 'Não dá para desfazer.' })
    expect(dialogo).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()

    await user.keyboard('{Enter}') // Enter no foco inicial é Cancelar, nunca confirma
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('Esc cancela', async () => {
    const onCancel = vi.fn()
    render(<ConfirmDialog title="T" text="x" confirmLabel="Apagar" onCancel={onCancel} open />)
    await userEvent.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('com loading não deixa confirmar duas vezes', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog title="T" text="x" confirmLabel="Apagar" loading onConfirm={onConfirm} open />)
    const botao = screen.getByRole('button', { name: 'Salvando...' })
    expect(botao).toBeDisabled()
    await userEvent.click(botao)
    await userEvent.click(botao)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('tom neutro usa o botão principal e o perigoso usa o destrutivo', () => {
    const { rerender } = render(<ConfirmDialog title="T" text="x" confirmLabel="Ok" tone="neutral" open />)
    expect(screen.getByRole('button', { name: 'Ok' })).toHaveClass('lm-btn--primary')
    rerender(<ConfirmDialog title="T" text="x" confirmLabel="Ok" open />)
    expect(screen.getByRole('button', { name: 'Ok' })).toHaveClass('lm-btn--destructive')
  })
})

describe('Toast', () => {
  it('mostra Desfazer e chama onUndo', async () => {
    const onUndo = vi.fn()
    render(<Toast message="Tarefa concluída" onUndo={onUndo} />)
    expect(screen.getByRole('status')).toHaveTextContent('Tarefa concluída')
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })
})

describe('ConfirmDialog sobre uma Sheet', () => {
  function Exemplo({ onConfirm }: { onConfirm?: () => void }) {
    const [folha, setFolha] = useState(false)
    const [pergunta, setPergunta] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setFolha(true)}>Abrir folha</button>
        <Sheet title="Editar tarefa" open={folha} onClose={() => setFolha(false)}>
          <button type="button" onClick={() => setPergunta(true)}>Apagar tarefa</button>
        </Sheet>
        <ConfirmDialog
          open={pergunta}
          title="Apagar?"
          text="Não dá para desfazer."
          confirmLabel="Apagar"
          onCancel={() => setPergunta(false)}
          onConfirm={() => {
            onConfirm?.()
            setPergunta(false)
            setFolha(false)
          }}
        />
      </>
    )
  }

  it('Esc fecha só o diálogo e o foco volta ao botão dentro da folha', async () => {
    const user = userEvent.setup()
    render(<Exemplo />)
    await user.click(screen.getByRole('button', { name: 'Abrir folha' }))
    await user.click(screen.getByRole('button', { name: 'Apagar tarefa' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Editar tarefa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apagar tarefa' })).toHaveFocus()
  })

  it('confirmar fecha os dois e o foco volta a quem abriu a folha', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Exemplo onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Abrir folha' }))
    await user.click(screen.getByRole('button', { name: 'Apagar tarefa' }))
    await user.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir folha' })).toHaveFocus()
  })

  it('com loading, Cancelar, Esc e toque fora não fecham, e o texto de loading aparece', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(<ConfirmDialog open loading loadingLabel="Apagando..." title="T" text="x" confirmLabel="Apagar" onCancel={onCancel} />)
    expect(screen.getByRole('button', { name: 'Apagando...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    await user.keyboard('{Escape}')
    fireEvent.pointerDown(document.body) // toque fora
    expect(onCancel).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})

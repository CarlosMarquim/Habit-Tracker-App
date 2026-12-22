// @vitest-environment jsdom
import { onlineManager, useQuery } from '@tanstack/react-query'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/render'
import { QueryBoundary } from './QueryBoundary'

afterEach(() => {
  vi.useRealTimers()
})

function Tela({ ler, enabled }: { ler: () => Promise<string>; enabled?: boolean }) {
  const consulta = useQuery({ queryKey: ['nome'], queryFn: ler, enabled })
  const outra = useQuery({ queryKey: ['outra'], queryFn: async () => 'ok', initialData: 'ok' })
  return (
    <QueryBoundary queries={[outra, consulta]} skeleton={<p>Esqueleto</p>}>
      <p>Conteúdo: {consulta.data ?? 'nada'}</p>
    </QueryBoundary>
  )
}

describe('QueryBoundary', () => {
  it('só mostra o skeleton depois de 150 ms', async () => {
    vi.useFakeTimers()
    let responder: (nome: string) => void = () => {}
    renderApp(<Tela ler={() => new Promise((resolve) => (responder = resolve))} />)
    act(() => vi.advanceTimersByTime(149))
    expect(screen.queryByText('Esqueleto')).toBeNull()
    expect(screen.queryByText(/Conteúdo/)).toBeNull()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByText('Esqueleto')).toBeInTheDocument()

    responder('Ana')
    await act(() => vi.advanceTimersByTimeAsync(10))
    expect(screen.getByText('Conteúdo: Ana')).toBeInTheDocument()
    expect(screen.queryByText('Esqueleto')).toBeNull()
  })

  it('erro mostra "Não foi possível carregar." e Tentar de novo refaz a consulta', async () => {
    const ler = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue('Ana')
    renderApp(<Tela ler={ler} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar.')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Conteúdo: Ana')).toBeInTheDocument()
    expect(ler).toHaveBeenCalledTimes(2)
  })

  it('erro ao atualizar em segundo plano não esconde o que já estava na tela', async () => {
    const ler = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('sem rede'))
    const { queryClient } = renderApp(<Tela ler={ler} />, { seed: [[['nome'], 'Ana']] })
    await act(() => queryClient.invalidateQueries({ queryKey: ['nome'] }))
    expect(queryClient.getQueryState(['nome'])?.status).toBe('error')
    expect(screen.getByText('Conteúdo: Ana')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('consulta desligada não conta como carregando', () => {
    renderApp(<Tela ler={async () => 'Ana'} enabled={false} />)
    expect(screen.getByText('Conteúdo: nada')).toBeInTheDocument()
  })
})

describe('QueryBoundary sem internet', () => {
  afterEach(() => act(() => onlineManager.setOnline(true)))

  it('consulta pausada sem dado mostra o aviso, não o esqueleto', () => {
    vi.useFakeTimers()
    onlineManager.setOnline(false)
    renderApp(<Tela ler={async () => 'Ana'} />)
    act(() => vi.advanceTimersByTime(500))
    expect(screen.getByText('Sem conexão. Isto aparece quando a internet voltar.')).toBeInTheDocument()
    expect(screen.queryByText('Esqueleto')).toBeNull()
  })

  it('consulta pausada com dado guardado mostra a tela', () => {
    onlineManager.setOnline(false)
    renderApp(<Tela ler={async () => 'Ana'} />, { seed: [[['nome'], 'Ana']] })
    expect(screen.getByText('Conteúdo: Ana')).toBeInTheDocument()
  })

  it('quando a internet volta, o conteúdo aparece', async () => {
    onlineManager.setOnline(false)
    renderApp(<Tela ler={async () => 'Ana'} />)
    expect(screen.getByText(/Sem conexão/)).toBeInTheDocument()
    act(() => onlineManager.setOnline(true))
    expect(await screen.findByText('Conteúdo: Ana')).toBeInTheDocument()
  })
})

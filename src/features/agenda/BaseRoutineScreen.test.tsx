// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { deleteBaseBlock, deleteUndoneWeek, saveBaseBlock, saveBlockType, updateBaseBlock } from '../../data/agenda'
import { bank, bloco, resetBank, semana, tipo } from '../../test/agendaBank'
import { jaComecou } from '../../test/habitData'
import { renderApp } from '../../test/render'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/agenda', async (original) => ({
  ...(await original<typeof import('../../data/agenda')>()),
  listBlockTypes: vi.fn(),
  listBaseBlocks: vi.fn(),
  listStoredWeeksFrom: vi.fn(),
  saveBlockType: vi.fn(),
  updateBlockType: vi.fn(),
  deleteBlockType: vi.fn(),
  saveBaseBlock: vi.fn(),
  updateBaseBlock: vi.fn(),
  deleteBaseBlock: vi.fn(),
  deleteUndoneWeek: vi.fn(),
}))

const HOJE = '2026-12-21' // segunda
const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'
const MUDOU = 'A rotina mudou. Estas semanas já planejadas mantêm o plano antigo:'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

function abrir(start: Partial<typeof bank> = { types: [tipo('fac', 'Faculdade')] }) {
  resetBank(start)
  return reabrir()
}

/** Como recarregar o app: cache novo, com o que está no banco. */
function reabrir(user = 'u1') {
  return renderApp(<AppRoutes />, {
    route: '/agenda/rotina',
    seed: [jaComecou, [['profile'], { id: user, name: 'Ana', theme: 'system' }], [['blockTypes'], bank.types], [['baseBlocks'], bank.base], [['weeksFrom', HOJE], bank.weeks], ...AGENDA],
  })
}

/** O que a aba Agenda lê: aqui, nenhuma semana aberta ainda. */
const AGENDA: [QueryKey, unknown][] = [[['week', HOJE], null], [['week', '2026-12-14'], null], [['tasks'], []]]

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const dia = (name: string) => screen.getByRole('region', { name })
const folha = (name: string) => screen.queryByRole('dialog', { name })
const horario = (name: 'Início' | 'Fim', value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } })
const adicionarEm = (name: string) => userEvent.click(within(dia(name)).getByRole('button', { name: `Adicionar bloco: ${name}` }))
const enviar = () => userEvent.click(botao('Adicionar bloco'))

describe('rotina base', () => {
  it('mostra os blocos no dia deles, por horário', () => {
    abrir({
      types: [tipo('fac', 'Faculdade'), tipo('tre', 'Treino', 'musgo')],
      base: [
        bloco('b', 'tre', { start: '06:00', end: '07:30', detail: 'Corrida' }),
        bloco('a', 'fac'),
        bloco('c', 'fac', { weekday: 3 }),
      ],
    })
    const segunda = within(dia('Segunda')).getAllByRole('button', { name: /^Editar/ })
    expect(segunda.map((b) => b.textContent)).toEqual(['06:00 – 07:30Treino · Corrida', '08:00 – 12:00Faculdade'])
    expect(within(dia('Quarta')).getByText('Faculdade')).toBeInTheDocument()
  })

  it('dia sem bloco mostra "Dia livre."', () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
    expect(within(dia('Segunda')).queryByText('Dia livre.')).toBeNull()
    expect(within(dia('Domingo')).getByText('Dia livre.')).toBeInTheDocument()
    expect(screen.getAllByText('Dia livre.')).toHaveLength(6)
  })

  it('fim antes do início mostra "O fim precisa ser depois do início." e não grava', async () => {
    abrir()
    await adicionarEm('Terça')
    await userEvent.click(botao('Faculdade'))
    horario('Início', '10:00')
    horario('Fim', '09:00')
    await enviar()
    expect(screen.getByRole('alert')).toHaveTextContent('O fim precisa ser depois do início.')
    expect(saveBaseBlock).not.toHaveBeenCalled()

    horario('Fim', '11:00')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.type(screen.getByLabelText('Detalhe'), ' Cálculo ')
    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    expect(bank.base).toEqual([{ id: expect.any(String), typeId: 'fac', weekday: 2, start: '10:00', end: '11:00', detail: 'Cálculo' }])
    expect(within(dia('Terça')).getByText('10:00 – 11:00')).toBeInTheDocument()
  })

  it('sem escolher o tipo, avisa e não grava', async () => {
    abrir()
    await adicionarEm('Terça')
    await enviar()
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha um tipo de bloco.')
    expect(saveBaseBlock).not.toHaveBeenCalled()
  })

  it('sem horário, avisa e não grava', async () => {
    abrir()
    await adicionarEm('Terça')
    await userEvent.click(botao('Faculdade'))
    horario('Fim', '')
    await enviar()
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o início e o fim.')
    expect(saveBaseBlock).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Fim')).toBeInvalid()
    expect(screen.getByLabelText('Início')).toBeValid()

    horario('Fim', '10:00')
    horario('Início', '')
    await enviar()
    expect(screen.getByLabelText('Início')).toBeInvalid()
    expect(screen.getByLabelText('Início')).toHaveAccessibleDescription('Preencha o início e o fim.')
    expect(screen.getByLabelText('Fim')).toBeValid()
  })

  it('editar grava só o que mudou', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac', { detail: 'Cálculo' })] })
    await userEvent.click(botao(/^Editar Faculdade/))
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
    expect(vi.mocked(updateBaseBlock).mock.calls.map(([, ...args]) => args)).toEqual([['a', { weekday: 5 }]])
    expect(saveBaseBlock).not.toHaveBeenCalled()
    expect(within(dia('Sexta')).getByText('Faculdade')).toBeInTheDocument()
  })

  it('com a folha aberta, o que não foi mexido acompanha outro aparelho, e só o dia é gravado', async () => {
    const { queryClient } = abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac', { detail: 'Cálculo' })] })
    await userEvent.click(botao(/^Editar Faculdade/))
    bank.base = [bloco('a', 'fac', { detail: 'Prova' })]
    act(() => void queryClient.setQueryData(['baseBlocks'], bank.base))
    await waitFor(() => expect(screen.getByLabelText('Detalhe')).toHaveValue('Prova'))
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
    expect(bank.base).toMatchObject([{ weekday: 5, detail: 'Prova' }])
    expect(vi.mocked(updateBaseBlock).mock.calls.map(([, ...args]) => args)).toEqual([['a', { weekday: 5 }]])
  })

  it('editar um bloco apagado em outro aparelho explica, sem o aviso geral', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
    await userEvent.click(botao(/^Editar Faculdade/))
    bank.base = []
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText('Este bloco não está mais na rotina.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
  })

  it('reaberta durante uma edição que falha, a folha volta a mostrar o que está guardado', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
    let falhar = () => {}
    vi.mocked(updateBaseBlock).mockReturnValueOnce(new Promise<void>((_, reject) => (falhar = () => reject(new Error('sem rede')))))
    await userEvent.click(botao(/^Editar Faculdade/))
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    expect(botao('Salvando...')).toBeDisabled()
    expect(botao('Sex')).toBeDisabled() // o que mudasse agora se perderia ao fechar
    await userEvent.click(botao('Cancelar'))
    await userEvent.click(botao(/^Editar Faculdade/)) // já aparece na sexta
    expect(botao('Sex')).toHaveAttribute('aria-pressed', 'true')
    await act(async () => falhar())
    await waitFor(() => expect(botao('Seg')).toHaveAttribute('aria-pressed', 'true'))
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    await waitFor(() => expect(bank.base).toMatchObject([{ weekday: 5 }]))
  })

  it('salvar sem mudar nada só fecha', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')], weeks: [semana('2026-12-28')] })
    await userEvent.click(botao(/^Editar Faculdade/))
    await userEvent.click(botao('Salvar'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
    expect(updateBaseBlock).not.toHaveBeenCalled()
    expect(screen.queryByText(MUDOU)).toBeNull()
  })

  it('remover tira o bloco; se falhar, a folha fica e o bloco volta', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
    vi.mocked(deleteBaseBlock).mockRejectedValueOnce(new Error('sem rede'))
    await userEvent.click(botao(/^Editar Faculdade/))
    await userEvent.click(botao('Remover da rotina'))
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(folha('Editar bloco')).toBeInTheDocument()

    await userEvent.click(botao('Remover da rotina'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
    expect(bank.base).toEqual([])
    expect(within(dia('Segunda')).getByText('Dia livre.')).toBeInTheDocument()
  })

  it('a folha espera gravar, não envia duas vezes e pode ser fechada', async () => {
    abrir()
    let responder = () => {}
    vi.mocked(saveBaseBlock).mockReturnValueOnce(new Promise<void>((resolve) => (responder = resolve)))
    await adicionarEm('Terça')
    await userEvent.click(botao('Faculdade'))
    const form = botao('Adicionar bloco').closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(botao('Salvando...')).toBeDisabled())
    expect(saveBaseBlock).toHaveBeenCalledTimes(1)
    expect(folha('Novo bloco')).toBeInTheDocument()

    await userEvent.click(botao('Fechar'))
    expect(folha('Novo bloco')).toBeNull()
    // a resposta atrasada não fecha a folha aberta depois
    await adicionarEm('Quarta')
    await act(async () => responder())
    expect(folha('Novo bloco')).toBeInTheDocument()
  })
})

describe('tipo dentro da folha do bloco', () => {
  it('sem nenhum tipo, sugere Faculdade, Trabalho, Estudo e Treino e cria o escolhido ao salvar', async () => {
    abrir({})
    await adicionarEm('Segunda')
    const tipos = within(screen.getByRole('group', { name: 'Tipo de bloco' }))
    expect(tipos.getAllByRole('button').map((b) => b.textContent)).toEqual(['Faculdade', 'Trabalho', 'Estudo', 'Treino'])
    await userEvent.click(botao('Estudo'))
    expect(saveBlockType).not.toHaveBeenCalled()

    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    expect(bank.types).toEqual([{ id: expect.any(String), name: 'Estudo', color: 'ardosia' }])
    expect(bank.base).toMatchObject([{ typeId: bank.types[0].id, weekday: 1 }])
  })

  it('se o bloco falhar depois do tipo criado, tentar de novo não cria outro tipo nem outro bloco', async () => {
    abrir({})
    // gravou, mas a resposta se perdeu
    vi.mocked(saveBaseBlock).mockImplementationOnce(async (_db, block) => {
      bank.base = [block]
      throw new Error('sem rede')
    })
    await adicionarEm('Segunda')
    await userEvent.click(botao('Treino'))
    await userEvent.type(screen.getByLabelText('Detalhe'), 'Corrida')
    await enviar()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(screen.getByLabelText('Detalhe')).toHaveValue('Corrida')
    expect(botao('Treino')).toHaveAttribute('aria-pressed', 'true')

    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    expect(saveBlockType).toHaveBeenCalledTimes(1)
    expect(bank.types).toHaveLength(1)
    expect(bank.base).toHaveLength(1)
  })

  it('tentar de novo depois de uma falha manda o mesmo id; só abrir a folha outra vez gera outro', async () => {
    abrir({ types: [tipo('fac', 'Faculdade')] })
    vi.mocked(saveBaseBlock).mockRejectedValueOnce(new Error('sem rede'))
    await adicionarEm('Segunda')
    await userEvent.click(botao('Faculdade'))
    await enviar()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    await adicionarEm('Segunda')
    await userEvent.click(botao('Faculdade'))
    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    const ids = vi.mocked(saveBaseBlock).mock.calls.map(([, block]) => block.id)
    expect(ids).toHaveLength(3)
    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).not.toBe(ids[0])
  })

  it('se o tipo falhar, o bloco nem é enviado', async () => {
    abrir({})
    vi.mocked(saveBlockType).mockRejectedValueOnce(new Error('sem rede'))
    await adicionarEm('Segunda')
    await userEvent.click(botao('Treino'))
    await enviar()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(saveBaseBlock).not.toHaveBeenCalled()
    expect(botao('Treino')).toHaveAttribute('aria-pressed', 'true')
  })

  it('"Novo tipo" dentro da folha cria o tipo e já o deixa escolhido', async () => {
    abrir()
    await adicionarEm('Segunda')
    await userEvent.type(screen.getByLabelText('Detalhe'), 'Sparring')
    await userEvent.click(botao('Novo tipo'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'Jiu-jitsu')
    expect(screen.getByRole('radio', { name: 'Musgo' })).toBeChecked() // ardósia já é de Faculdade
    await userEvent.click(botao('Criar tipo'))
    await waitFor(() => expect(folha('Novo tipo')).toBeNull())
    expect(bank.types).toContainEqual({ id: expect.any(String), name: 'Jiu-jitsu', color: 'musgo' })
    expect(botao('Jiu-jitsu')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Detalhe')).toHaveValue('Sparring')
    expect(saveBaseBlock).not.toHaveBeenCalled()

    await enviar()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    expect(bank.base).toMatchObject([{ typeId: bank.types.find((t) => t.name === 'Jiu-jitsu')!.id, detail: 'Sparring' }])
  })
})

describe('tipo que mudou por baixo da folha', () => {
  it('"Novo tipo" que responde depois de fechado não troca o tipo escolhido', async () => {
    abrir()
    let responder = () => {}
    vi.mocked(saveBlockType).mockReturnValueOnce(new Promise<void>((resolve) => (responder = resolve)))
    await adicionarEm('Segunda')
    await userEvent.click(botao('Novo tipo'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'Jiu-jitsu')
    await userEvent.click(botao('Criar tipo'))
    await userEvent.click(within(folha('Novo tipo')!).getByRole('button', { name: 'Fechar' }))
    await userEvent.click(botao('Faculdade'))
    await act(async () => responder())
    expect(botao('Faculdade')).toHaveAttribute('aria-pressed', 'true')
  })

  it('tipo apagado em outro aparelho: a falha relê os tipos', async () => {
    abrir({ types: [tipo('fac', 'Faculdade'), tipo('tre', 'Treino', 'musgo')] })
    bank.types = [tipo('fac', 'Faculdade')]
    await adicionarEm('Segunda')
    await userEvent.click(botao('Treino'))
    await enviar()
    expect(await screen.findByText('Este tipo de bloco não existe mais.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Treino' })).toBeNull())
    await enviar()
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha um tipo de bloco.')
  })
})

describe('aviso de rotina mudada', () => {
  const comSemanas = (weeks: typeof bank.weeks) => abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')], weeks })
  async function mudarRotina() {
    await userEvent.click(botao(/^Editar Faculdade/))
    await userEvent.click(botao('Remover da rotina'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
  }
  const refazer = (periodo: string) =>
    within(screen.getByRole('group', { name: periodo })).getByRole('button', { name: 'Refazer a partir da nova rotina' })

  it('depois de mudar a rotina, o aviso lista as semanas de weeksToOfferRedo; sem nenhuma, não aparece', async () => {
    const { unmount } = comSemanas([semana('2026-12-21'), semana('2026-12-28')])
    expect(screen.queryByText(MUDOU)).toBeNull()
    await mudarRotina()
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
    expect(refazer('21 a 27 de dezembro')).toBeInTheDocument()
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
    expect(screen.getByText('Refazer descarta os ajustes daquela semana.')).toBeInTheDocument()
    unmount()

    comSemanas([semana('2026-12-21', true)]) // a atual já tem bloco feito
    await mudarRotina()
    expect(screen.queryByText(MUDOU)).toBeNull()
  })

  it('relê as semanas: bloco marcado em outro aparelho tira a semana do aviso', async () => {
    comSemanas([semana('2026-12-21'), semana('2026-12-28')])
    bank.weeks = [semana('2026-12-21', true), semana('2026-12-28')]
    await mudarRotina()
    await waitFor(() => expect(screen.queryByRole('group', { name: '21 a 27 de dezembro' })).toBeNull())
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
  })

  it('Refazer pede confirmação e apaga a cópia só daquela semana', async () => {
    const { queryClient } = comSemanas([semana('2026-12-21'), semana('2026-12-28')])
    queryClient.setQueryData(['week', '2026-12-21'], semana('2026-12-21'))
    queryClient.setQueryData(['week', '2026-12-28'], semana('2026-12-28'))
    await mudarRotina()
    await userEvent.click(refazer('28 de dezembro a 3 de janeiro'))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('28 de dezembro a 3 de janeiro')
    await userEvent.click(botao('Cancelar'))
    expect(deleteUndoneWeek).not.toHaveBeenCalled()

    await userEvent.click(refazer('28 de dezembro a 3 de janeiro'))
    await userEvent.click(botao('Refazer semana'))
    await waitFor(() => expect(bank.weeks.map((w) => w.weekStart)).toEqual(['2026-12-21']))
    expect(deleteUndoneWeek).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('group', { name: '28 de dezembro a 3 de janeiro' })).toBeNull())
    expect(refazer('21 a 27 de dezembro')).toBeInTheDocument()
    // a cópia também sai do cache que a aba Agenda lê
    expect(queryClient.getQueryData(['week', '2026-12-28'])).toBeNull()
    await waitFor(() => expect(queryClient.getQueryState(['week', '2026-12-28'])?.isInvalidated).toBe(true))
    expect(queryClient.getQueryData(['week', '2026-12-21'])).toEqual(semana('2026-12-21'))
  })

  it('bloco feito em outro aparelho: refazer é recusado, diz por quê e a semana sai do aviso', async () => {
    comSemanas([semana('2026-12-21'), semana('2026-12-28')])
    await mudarRotina()
    bank.weeks = [semana('2026-12-21', true), semana('2026-12-28')]
    await userEvent.click(refazer('21 a 27 de dezembro'))
    await userEvent.click(botao('Refazer semana'))
    expect(await screen.findByText('Essa semana já tem bloco feito, então ela fica como está.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    expect(bank.weeks).toHaveLength(2)
    await waitFor(() => expect(screen.queryByRole('group', { name: '21 a 27 de dezembro' })).toBeNull())
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
  })

  it('a pergunta fecha se a semana sai do aviso, e não reabre se ela voltar', async () => {
    const { queryClient } = comSemanas([semana('2026-12-28')])
    await mudarRotina()
    await userEvent.click(refazer('28 de dezembro a 3 de janeiro'))
    act(() => void queryClient.setQueryData(['weeksFrom', HOJE], []))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    act(() => void queryClient.setQueryData(['weeksFrom', HOJE], [semana('2026-12-28')]))
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('sair da tela e voltar mantém o aviso', async () => {
    comSemanas([semana('2026-12-28')])
    await mudarRotina()
    await userEvent.click(botao('Voltar'))
    await userEvent.click(botao('Montar rotina base'))
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
  })

  it('recarregar mantém o aviso, só para a mesma conta', async () => {
    const { unmount } = comSemanas([semana('2026-12-28')])
    await mudarRotina()
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
    unmount()
    const outra = reabrir('u2')
    expect(screen.queryByText(MUDOU)).toBeNull()
    outra.unmount()
    reabrir()
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
  })

  it('sem armazenamento no aparelho, o aviso ainda vale até fechar o app', async () => {
    for (const metodo of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, metodo).mockImplementation(() => {
        throw new Error('bloqueado')
      })
    }
    comSemanas([semana('2026-12-28')])
    await mudarRotina()
    await userEvent.click(botao('Voltar'))
    await userEvent.click(botao('Montar rotina base'))
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
    await userEvent.click(botao('Manter como estão'))
    expect(screen.queryByText(MUDOU)).toBeNull()
  })

  it('"Manter como estão" dispensa o aviso; outra mudança na rotina oferece de novo', async () => {
    const { unmount } = comSemanas([semana('2026-12-28')])
    await mudarRotina()
    await userEvent.click(await screen.findByRole('button', { name: 'Manter como estão' }))
    expect(screen.queryByText(MUDOU)).toBeNull()
    expect(deleteUndoneWeek).not.toHaveBeenCalled()
    unmount()
    reabrir()
    expect(screen.queryByText(MUDOU)).toBeNull()

    await adicionarEm('Terça')
    await userEvent.click(botao('Faculdade'))
    await enviar()
    expect(await screen.findByText(MUDOU)).toBeInTheDocument()
  })

  it('semana criada ou refeita depois da mudança já segue a rotina e não entra no aviso', async () => {
    const { unmount } = comSemanas([semana('2026-12-21'), semana('2026-12-28')])
    await mudarRotina()
    await userEvent.click(refazer('21 a 27 de dezembro'))
    await userEvent.click(botao('Refazer semana'))
    await waitFor(() => expect(bank.weeks).toHaveLength(1))
    unmount()
    bank.weeks = [semana('2026-12-21'), semana('2026-12-28'), semana('2027-01-04')]
    reabrir()
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Refazer a partir da nova rotina' })).toHaveLength(1)
  })

  it('se refazer falhar, a semana volta ao aviso', async () => {
    comSemanas([semana('2026-12-28')])
    await mudarRotina()
    vi.mocked(deleteUndoneWeek).mockRejectedValueOnce(new Error('sem rede'))
    await userEvent.click(refazer('28 de dezembro a 3 de janeiro'))
    await userEvent.click(botao('Refazer semana'))
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(refazer('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
  })
})

it('da Agenda se chega à rotina base, e dela aos tipos', async () => {
  resetBank()
  renderApp(<AppRoutes />, { route: '/agenda', seed: [jaComecou, [['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['blockTypes'], []], [['baseBlocks'], []], ...AGENDA] })
  await userEvent.click(botao('Montar rotina base'))
  expect(screen.getByRole('heading', { level: 1, name: 'Rotina base' })).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: 'Tipos de bloco' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Tipos de bloco' })).toBeInTheDocument()
  await userEvent.click(botao('Voltar'))
  expect(screen.getByRole('heading', { level: 1, name: 'Rotina base' })).toBeInTheDocument()
})

it('rotina base sem internet explica', async () => {
  abrir()
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar a rotina, conecte-se à internet.')
})

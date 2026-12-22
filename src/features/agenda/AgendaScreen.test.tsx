// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { ensureWeekCopy, getStoredWeek, refillEmptyWeek, replaceWeek, saveWeekBlock, updateWeekBlock } from '../../data/agenda'
import { listTasks, updateTask } from '../../data/tasks'
import { materializeWeek, type StoredWeek, type WeekBlock } from '../../domain/agenda'
import type { Task } from '../../domain/tasks'
import { bank, bloco, guardada, mockWeeks, resetBank, tipo } from '../../test/agendaBank'
import { jaComecou } from '../../test/habitData'
import { renderApp } from '../../test/render'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/tasks', () => ({ listTasks: vi.fn(), saveTask: vi.fn(), updateTask: vi.fn(), deleteTask: vi.fn() }))
vi.mock('../../data/goals', async (original) => ({
  ...(await original<typeof import('../../data/goals')>()),
  listGoals: vi.fn(async () => []),
}))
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
  getStoredWeek: vi.fn(),
  ensureWeekCopy: vi.fn(),
  refillEmptyWeek: vi.fn(),
  replaceWeek: vi.fn(),
  saveWeekBlock: vi.fn(),
  updateWeekBlock: vi.fn(),
  deleteWeekBlock: vi.fn(),
}))

const ATUAL = '2026-12-21' // hoje é quarta, 23
const PASSADA = '2026-12-14'
const FUTURA = '2026-12-28'
const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'
const SUMIU = 'Este bloco não está mais nesta semana.'
const VAZIA = 'Esta semana está sem nenhum bloco.'
const types = [tipo('fac', 'Faculdade'), tipo('tre', 'Treino', 'musgo')]
const base = [
  bloco('a', 'fac', { weekday: 3 }),
  bloco('b', 'tre', { weekday: 3, start: '14:00', end: '15:30' }),
  bloco('c', 'tre', { weekday: 5, start: '06:00', end: '07:00', detail: 'Corrida' }),
]
/** A semana guardada, igual à rotina, com mudanças em alguns blocos. */
const copia = (start: string, mudancas: Record<string, Partial<WeekBlock>> = {}): StoredWeek => ({
  weekStart: start,
  blocks: materializeWeek(start, base).map((b) => ({ ...b, ...mudancas[b.id.split('@')[0]] })),
})

let tarefas: Task[]

beforeEach(() => {
  tarefas = []
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 9) })
  vi.mocked(listTasks).mockReset().mockImplementation(async () => tarefas)
  vi.mocked(updateTask).mockReset().mockImplementation(async (_db, id, patch) => {
    tarefas = tarefas.map((t) => (t.id === id ? { ...t, ...patch } : t))
  })
})
afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

function abrir(start: Partial<typeof bank> = {}) {
  resetBank({ types, base, ...start })
  mockWeeks()
  return reabrir()
}

function reabrir() {
  return renderApp(<AppRoutes />, {
    route: '/agenda',
    seed: [jaComecou, [['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['blockTypes'], bank.types], [['baseBlocks'], bank.base]],
  })
}

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const dia = (name: string) => screen.findByRole('region', { name: new RegExp(`^${name}`) })
const folha = (name: string) => screen.queryByRole('dialog', { name })
const marca = (onde: HTMLElement, name: RegExp) => within(onde).getByRole('checkbox', { name })
const noBanco = (id: string) => guardada(ATUAL)?.blocks.find((b) => b.id === id)
const gravacoes = () => vi.mocked(updateWeekBlock).mock.calls.map(([, ...args]) => args)
/** Espera a cópia automática da semana atual terminar. */
const copiada = () => waitFor(() => expect(guardada(ATUAL)).toBeDefined())
async function irPara(seta: 'Semana anterior' | 'Próxima semana', periodo: string) {
  await userEvent.click(botao(seta))
  expect(screen.getByText(periodo)).toBeInTheDocument()
}
const editar = async (name: RegExp) => userEvent.click(await screen.findByRole('button', { name }))
async function salvar() {
  await userEvent.click(botao('Salvar'))
  await waitFor(() => expect(folha('Editar bloco')).toBeNull())
}

describe('cópia da semana', () => {
  it('abrir a semana atual cria a cópia uma vez, com a rotina que está no banco', async () => {
    resetBank({ types, base: [...base, bloco('nova', 'fac', { weekday: 1 })] }) // mudou em outro aparelho
    mockWeeks()
    renderApp(<AppRoutes />, { route: '/agenda', seed: [jaComecou, [['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['blockTypes'], types], [['baseBlocks'], base]] })
    await waitFor(() => expect(guardada(ATUAL)?.blocks).toHaveLength(4))
    expect(await within(await dia('Segunda, 21')).findByText('Faculdade')).toBeInTheDocument()
    expect(ensureWeekCopy).toHaveBeenCalledTimes(1)
  })

  it('rotina esvaziada em outro aparelho: tenta copiar uma vez só e passa a mostrar o convite', async () => {
    resetBank({ types })
    mockWeeks()
    renderApp(<AppRoutes />, { route: '/agenda', seed: [jaComecou, [['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['blockTypes'], types], [['baseBlocks'], base]] })
    expect(await screen.findByRole('button', { name: 'Montar rotina base' })).toBeInTheDocument()
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(ensureWeekCopy).toHaveBeenCalledTimes(1)
    expect(guardada(ATUAL)).toBeUndefined()
  })

  it('refazer a semana atual e abri-la copia de novo, da rotina nova', async () => {
    abrir()
    await copiada()
    await userEvent.click(botao('Rotina base e tipos'))
    await editar(/^Editar Faculdade/)
    await userEvent.click(botao('Remover da rotina'))
    await userEvent.click(await screen.findByRole('button', { name: 'Refazer a partir da nova rotina' }))
    await userEvent.click(botao('Refazer semana'))
    await waitFor(() => expect(guardada(ATUAL)).toBeUndefined())
    await userEvent.click(botao('Voltar'))
    await waitFor(() => expect(guardada(ATUAL)?.blocks.map((b) => b.id)).toEqual(['b@2026-12-23', 'c@2026-12-25']))
  })

  it('a cópia automática faz reler as semanas que o aviso da rotina usa', async () => {
    resetBank({ types, base })
    mockWeeks()
    const { queryClient } = reabrir()
    queryClient.setQueryData(['weeksFrom', ATUAL], [])
    await copiada()
    await waitFor(() => expect(queryClient.getQueryState(['weeksFrom', ATUAL])?.isInvalidated).toBe(true))
  })

  it('a cópia automática que falhou é tentada de novo uma vez quando a rede volta', async () => {
    resetBank({ types, base })
    mockWeeks()
    vi.mocked(ensureWeekCopy).mockRejectedValueOnce(new Error('sem rede'))
    reabrir()
    await waitFor(() => expect(ensureWeekCopy).toHaveBeenCalledTimes(1))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(guardada(ATUAL)).toBeUndefined()

    act(() => onlineManager.setOnline(false))
    act(() => onlineManager.setOnline(true))
    await copiada()
    expect(ensureWeekCopy).toHaveBeenCalledTimes(2)
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(ensureWeekCopy).toHaveBeenCalledTimes(2) // uma vez só
  })

  it('semana que já existe no banco não é copiada, nem com blocos apagados', async () => {
    abrir({ weeks: [{ weekStart: ATUAL, blocks: copia(ATUAL).blocks.slice(0, 1) }] })
    expect(await within(await dia('Quarta, 23')).findByText('Faculdade')).toBeInTheDocument()
    expect(screen.queryByText('Treino')).toBeNull()
    expect(ensureWeekCopy).not.toHaveBeenCalled()
  })

  it('marcar um bloco de uma semana sem cópia cria a cópia inteira e depois grava o bloco, nessa ordem', async () => {
    resetBank({ types, base })
    mockWeeks()
    vi.mocked(ensureWeekCopy).mockRejectedValueOnce(new Error('sem rede')) // a cópia automática falha
    reabrir()
    const quarta = await dia('Quarta, 23')
    await waitFor(() => expect(ensureWeekCopy).toHaveBeenCalledTimes(1))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(ensureWeekCopy).toHaveBeenCalledTimes(1) // não fica tentando sem parar
    expect(screen.queryByText(AVISO_FALHA)).toBeNull() // a pessoa não fez nada, e a rotina continua na tela
    expect(guardada(ATUAL)).toBeUndefined()

    const caixa = marca(quarta, /^Faculdade/)
    act(() => {
      caixa.click() // toque duplo
      caixa.click()
    })
    await waitFor(() => expect(updateWeekBlock).toHaveBeenCalledTimes(2))
    expect(vi.mocked(ensureWeekCopy).mock.invocationCallOrder[1]).toBeLessThan(vi.mocked(updateWeekBlock).mock.invocationCallOrder[0])
    expect(gravacoes()[0]).toEqual(['a@2026-12-23', { done: true, actualMinutes: 240 }])
    await waitFor(() => expect(guardada(ATUAL)).toEqual(copia(ATUAL, { a: { done: true, actualMinutes: 240 } })))
    expect(marca(quarta, /^Faculdade/)).toBeChecked()
  })

  it('cópia que ficou sem nenhum bloco avisa e oferece trazer a rotina', async () => {
    abrir({ weeks: [{ weekStart: ATUAL, blocks: [] }] })
    expect(await screen.findByText(VAZIA)).toBeInTheDocument()
    expect(ensureWeekCopy).not.toHaveBeenCalled()
    await userEvent.click(botao('Trazer os blocos da rotina base'))
    expect(await within(await dia('Quarta, 23')).findByText('Faculdade')).toBeInTheDocument()
    await waitFor(() => expect(guardada(ATUAL)).toEqual(copia(ATUAL)))
    expect(refillEmptyWeek).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(VAZIA)).toBeNull()
  })

  it('trazer a rotina tira a semana do aviso de rotina mudada', async () => {
    localStorage.setItem(`rotina-mudou:u1:${ATUAL}`, '1')
    abrir({ weeks: [{ weekStart: ATUAL, blocks: [] }] })
    await userEvent.click(await screen.findByRole('button', { name: 'Trazer os blocos da rotina base' }))
    await waitFor(() => expect(localStorage.getItem(`rotina-mudou:u1:${ATUAL}`)).toBeNull())
  })

  it('semana passada guardada sem blocos só avisa: ela é só leitura', async () => {
    abrir({ weeks: [copia(ATUAL), { weekStart: PASSADA, blocks: [] }] })
    await irPara('Semana anterior', '14 a 20 de dezembro')
    expect(await screen.findByText(VAZIA)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Trazer os blocos da rotina base' })).toBeNull()
  })

  it('marcar depois de uma cópia que parou no meio não some calado: avisa e oferece trazer a rotina', async () => {
    resetBank({ types, base })
    mockWeeks()
    vi.mocked(ensureWeekCopy).mockImplementationOnce(async () => {
      bank.weeks = [{ weekStart: ATUAL, blocks: [] }]
      vi.mocked(getStoredWeek).mockRejectedValueOnce(new Error('sem rede')).mockRejectedValueOnce(new Error('sem rede')) // nem dá para reler
      throw new Error('sem rede')
    })
    reabrir()
    const quarta = await dia('Quarta, 23')
    await waitFor(() => expect(ensureWeekCopy).toHaveBeenCalledTimes(1))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    await userEvent.click(marca(quarta, /^Faculdade/))
    expect(await screen.findByText(SUMIU)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Trazer os blocos da rotina base' })).toBeInTheDocument()
  })
})

describe('marcar', () => {
  it('feito assume a duração planejada; o segundo toque abre o ajuste; desmarcar limpa a duração', async () => {
    abrir()
    await copiada()
    const quarta = await dia('Quarta, 23')
    await userEvent.click(marca(quarta, /^Treino/))
    await waitFor(() => expect(noBanco('b@2026-12-23')).toMatchObject({ done: true, actualMinutes: 90 }))
    await waitFor(() => expect(marca(quarta, /^Treino/)).toBeChecked())

    await userEvent.click(marca(quarta, /^Treino/))
    const ajuste = folha('Duração realizada')!
    expect(ajuste).toHaveTextContent('Treino')
    expect(ajuste).toHaveTextContent('planejado 1 h 30')
    const campo = within(ajuste).getByRole('textbox', { name: 'Minutos' })
    expect(campo).toHaveValue('90')
    await userEvent.clear(campo)
    await userEvent.type(campo, '75')
    expect(campo).toHaveValue('75')
    await userEvent.click(botao('Salvar'))
    expect(folha('Duração realizada')).toBeNull()
    expect(await within(quarta).findByText('feito em 1 h 15')).toBeInTheDocument()
    await waitFor(() => expect(noBanco('b@2026-12-23')).toMatchObject({ done: true, actualMinutes: 75 }))

    await userEvent.click(marca(quarta, /^Treino/))
    await userEvent.click(botao('Desmarcar bloco'))
    expect(folha('Duração realizada')).toBeNull()
    await waitFor(() => expect(marca(quarta, /^Treino/)).not.toBeChecked())
    await waitFor(() => expect(noBanco('b@2026-12-23')).toMatchObject({ done: false, actualMinutes: null }))
  })

  it('com 0 minutos, Salvar fica desligado e Enter explica em vez de ignorar', async () => {
    abrir()
    await copiada()
    const quarta = await dia('Quarta, 23')
    await userEvent.click(marca(quarta, /^Treino/))
    await waitFor(() => expect(marca(quarta, /^Treino/)).toBeChecked())
    await userEvent.click(marca(quarta, /^Treino/))
    const campo = within(folha('Duração realizada')!).getByRole('textbox', { name: 'Minutos' })
    await userEvent.clear(campo)
    await userEvent.type(campo, '0')
    expect(botao('Salvar')).toBeDisabled()
    await userEvent.type(campo, '{Enter}')
    expect(within(folha('Duração realizada')!).getByText('Informe pelo menos 1 minuto.')).toBeInTheDocument()
  })

  it('marcar um bloco apagado em outro aparelho avisa, relê e não o traz de volta', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    const quarta = await dia('Quarta, 23')
    bank.weeks = [{ weekStart: ATUAL, blocks: copia(ATUAL).blocks.slice(1) }]
    await userEvent.click(marca(quarta, /^Faculdade/))
    expect(await screen.findByText(SUMIU)).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    await waitFor(() => expect(screen.queryByText('Faculdade')).toBeNull())
    expect(guardada(ATUAL)?.blocks).toHaveLength(2)
  })

  it('bloco de até 30 minutos não tem o atalho "−30 min"', async () => {
    abrir({ weeks: [copia(ATUAL, { b: { end: '14:30', done: true, actualMinutes: 30 } })] })
    await userEvent.click(marca(await dia('Quarta, 23'), /^Treino/))
    expect(botao('+30 min')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '−30 min' })).toBeNull()
  })

  it('no ajuste, os atalhos partem do planejado, e zero não salva', async () => {
    abrir({ weeks: [copia(ATUAL, { b: { done: true, actualMinutes: 100 } })] })
    await userEvent.click(marca(await dia('Quarta, 23'), /^Treino/))
    const campo = screen.getByRole('textbox', { name: 'Minutos' })
    expect(campo).toHaveValue('100')
    await userEvent.click(botao('+30 min'))
    expect(campo).toHaveValue('120')
    await userEvent.click(botao('Como planejado'))
    expect(campo).toHaveValue('90')
    expect(botao('Como planejado')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(botao('Menos 15'))
    expect(campo).toHaveValue('75')
    await userEvent.clear(campo)
    await userEvent.type(campo, '0')
    expect(botao('Salvar')).toBeDisabled()
  })

  it('campo de minutos vazio não grava o algarismo que sobrou', async () => {
    abrir({ weeks: [copia(ATUAL, { b: { done: true, actualMinutes: 90 } })] })
    await userEvent.click(marca(await dia('Quarta, 23'), /^Treino/))
    const campo = screen.getByRole('textbox', { name: 'Minutos' })
    await userEvent.type(campo, '{Backspace}{Backspace}')
    await userEvent.click(botao('Salvar'))
    expect(screen.getByText('Use só números.')).toBeInTheDocument()
    expect(campo).toHaveValue('')
    expect(updateWeekBlock).not.toHaveBeenCalled()
    await userEvent.click(botao('Como planejado'))
    expect(campo).toHaveValue('90')
    expect(screen.queryByText('Use só números.')).toBeNull()
  })

  it('se o banco recusa, a marca volta e o aviso aparece', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    const quarta = await dia('Quarta, 23')
    vi.mocked(updateWeekBlock).mockRejectedValueOnce(new Error('sem rede'))
    await userEvent.click(marca(quarta, /^Treino/))
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await waitFor(() => expect(marca(quarta, /^Treino/)).not.toBeChecked())
  })
})

describe('semanas', () => {
  it('semana passada é só leitura, com "Semana encerrada. Só para leitura."', async () => {
    abrir({ weeks: [copia(ATUAL), copia(PASSADA, { a: { done: true, actualMinutes: 200 } })] })
    await irPara('Semana anterior', '14 a 20 de dezembro')
    expect(await screen.findByText('Semana encerrada. Só para leitura.')).toBeInTheDocument()
    const quarta = await dia('Quarta, 16')
    expect(within(quarta).getByText('feito em 3 h 20')).toBeInTheDocument()
    expect(within(quarta).getByRole('img', { name: 'Faculdade: feito' })).toBeInTheDocument()
    expect(within(quarta).getByText('Treino')).toBeInTheDocument()
    expect(within(quarta).queryByRole('button')).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    for (const name of ['Adicionar bloco', 'Repetir semana passada']) expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('semana passada nunca aberta é copiada da rotina ao ser vista', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await irPara('Semana anterior', '14 a 20 de dezembro')
    await waitFor(() => expect(guardada(PASSADA)).toEqual(copia(PASSADA)))
  })

  it('semana futura pode ser editada, e editar cria a cópia', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await irPara('Próxima semana', '28 de dezembro a 3 de janeiro')
    const sexta = await dia('Sexta, 1')
    expect(guardada(FUTURA)).toBeUndefined() // olhar não cria a cópia
    expect(within(sexta).queryByRole('checkbox')).toBeNull() // só se marca na semana atual

    await editar(/^Editar Treino · Corrida/)
    const detalhe = screen.getByRole('textbox', { name: 'Detalhe' })
    await userEvent.clear(detalhe)
    await userEvent.type(detalhe, 'Natação')
    await salvar()
    expect(guardada(FUTURA)).toEqual(copia(FUTURA, { c: { detail: 'Natação' } }))
    expect(gravacoes()).toEqual([['c@2027-01-01', { detail: 'Natação' }]])
    expect(guardada(ATUAL)).toEqual(copia(ATUAL))
  })

  it('mudar o dia de um bloco o leva para o outro dia da mesma semana', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await editar(/^Editar Faculdade/)
    await userEvent.click(botao('Dom'))
    await salvar()
    expect(within(await dia('Domingo, 27')).getByText('Faculdade')).toBeInTheDocument()
    expect(within(await dia('Quarta, 23')).queryByText('Faculdade')).toBeNull()
    expect(gravacoes()).toEqual([['a@2026-12-23', { date: '2026-12-27' }]])
  })

  it('a semana de 28 de dezembro a 3 de janeiro abre e navega', async () => {
    vi.setSystemTime(new Date(2026, 11, 30, 9))
    abrir()
    expect(screen.getByText('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
    expect(await dia('Quarta, 30')).toHaveTextContent('Hoje')
    expect(within(await dia('Sexta, 1')).getByText(/Corrida/)).toBeInTheDocument()
    expect(botao('Qua 30, hoje')).toHaveAttribute('aria-current', 'date')
    await irPara('Próxima semana', '4 a 10 de janeiro')
    expect(await dia('Quarta, 6')).not.toHaveTextContent('Hoje')
    await irPara('Semana anterior', '28 de dezembro a 3 de janeiro')
    await irPara('Semana anterior', '21 a 27 de dezembro')
    await waitFor(() => expect(guardada(ATUAL)).toBeDefined())
  })

  it('na virada de domingo para segunda, a tela passa para a semana nova e a copia', async () => {
    vi.setSystemTime(new Date(2026, 11, 27, 23, 59))
    abrir({ weeks: [copia(ATUAL)] })
    await editar(/^Editar Faculdade/)
    vi.setSystemTime(new Date(2026, 11, 28, 0, 1))
    fireEvent(document, new Event('visibilitychange'))
    expect(await screen.findByText('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
    expect(folha('Editar bloco')).toBeNull() // o bloco era da semana que encerrou
    await waitFor(() => expect(guardada(FUTURA)).toEqual(copia(FUTURA)))
  })
})

describe('mudar blocos', () => {
  it('bloco avulso entra no dia escolhido na faixa; tentar de novo depois de uma falha não duplica', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await userEvent.click(await screen.findByRole('button', { name: 'Sáb 26' }))
    expect(botao('Sáb 26')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(botao('Adicionar bloco'))
    const nova = within(folha('Novo bloco')!)
    expect(nova.getByRole('button', { name: 'Sáb' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(nova.getByRole('button', { name: 'Faculdade' }))
    const gravar = vi.mocked(saveWeekBlock).getMockImplementation()!
    vi.mocked(saveWeekBlock).mockImplementationOnce(async (...args) => {
      await gravar(...args) // gravou, mas a resposta se perdeu
      throw new Error('sem rede')
    })
    await userEvent.click(nova.getByRole('button', { name: 'Adicionar bloco' }))
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await userEvent.click(nova.getByRole('button', { name: 'Adicionar bloco' }))
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    expect(guardada(ATUAL)?.blocks.filter((b) => b.origin === 'adhoc')).toEqual([
      { id: expect.any(String), date: '2026-12-26', start: '08:00', end: '09:00', typeId: 'fac', detail: null, done: false, actualMinutes: null, origin: 'adhoc' },
    ])
    expect(within(await dia('Sábado, 26')).getByText('Faculdade')).toBeInTheDocument()
  })

  it('tentar de novo depois de uma falha manda o mesmo id; só abrir a folha outra vez gera outro', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    const adicionar = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Adicionar bloco' }))
      await userEvent.click(within(folha('Novo bloco')!).getByRole('button', { name: 'Faculdade' }))
    }
    const enviarFolha = () => userEvent.click(within(folha('Novo bloco')!).getByRole('button', { name: 'Adicionar bloco' }))
    await adicionar()
    vi.mocked(saveWeekBlock).mockRejectedValueOnce(new Error('sem rede'))
    await enviarFolha()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await enviarFolha()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    await adicionar()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    await adicionar()
    await enviarFolha()
    await waitFor(() => expect(folha('Novo bloco')).toBeNull())
    const ids = vi.mocked(saveWeekBlock).mock.calls.map(([, block]) => block.id)
    expect(ids).toHaveLength(3)
    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).not.toBe(ids[0])
  })

  it('remover tira o bloco só daquela semana', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await irPara('Próxima semana', '28 de dezembro a 3 de janeiro')
    await editar(/^Editar Faculdade/)
    await userEvent.click(botao('Remover desta semana'))
    await waitFor(() => expect(folha('Editar bloco')).toBeNull())
    expect(guardada(FUTURA)?.blocks.map((b) => b.id)).toEqual(['b@2026-12-30', 'c@2027-01-01'])
    expect(guardada(ATUAL)).toEqual(copia(ATUAL))
    expect(bank.base).toEqual(base)
  })

  it('com a folha aberta, o que não foi mexido acompanha outro aparelho, e só o dia é gravado', async () => {
    const { queryClient } = abrir({ weeks: [copia(ATUAL)] })
    await editar(/^Editar Treino · Corrida/)
    bank.weeks = [copia(ATUAL, { c: { detail: 'Natação' } })]
    act(() => void queryClient.setQueryData(['week', ATUAL], bank.weeks[0]))
    await waitFor(() => expect(screen.getByLabelText('Detalhe')).toHaveValue('Natação'))
    await userEvent.click(botao('Sáb'))
    await salvar()
    expect(gravacoes()).toEqual([['c@2026-12-25', { date: '2026-12-26' }]])
    expect(noBanco('c@2026-12-25')).toMatchObject({ date: '2026-12-26', detail: 'Natação' })
  })

  it('edição que gravou mas falhou: voltar o dia e tentar de novo manda o dia outra vez', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await editar(/^Editar Faculdade/)
    const gravar = vi.mocked(updateWeekBlock).getMockImplementation()!
    vi.mocked(updateWeekBlock).mockImplementationOnce(async (...args) => {
      await gravar(...args)
      vi.mocked(getStoredWeek).mockRejectedValueOnce(new Error('sem rede')).mockRejectedValueOnce(new Error('sem rede'))
      throw new Error('sem rede')
    })
    await userEvent.click(botao('Sex'))
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await userEvent.click(botao('Qua'))
    await salvar()
    expect(noBanco('a@2026-12-23')?.date).toBe('2026-12-23')
  })

  it('editar um bloco apagado em outro aparelho avisa, fecha a folha e não o traz de volta', async () => {
    abrir({ weeks: [copia(ATUAL)] })
    await editar(/^Editar Faculdade/)
    bank.weeks = [{ weekStart: ATUAL, blocks: copia(ATUAL).blocks.slice(1) }]
    await userEvent.click(botao('Sex'))
    await salvar()
    expect(await screen.findByText(SUMIU)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Faculdade')).toBeNull())
    expect(guardada(ATUAL)?.blocks).toHaveLength(2)
  })

  it('tipo apagado em outro aparelho: a falha relê os tipos', async () => {
    abrir({ types: [...types, tipo('est', 'Estudo', 'nevoa')], weeks: [copia(ATUAL)] })
    await editar(/^Editar Faculdade/)
    bank.types = types
    await userEvent.click(botao('Estudo'))
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText('Este tipo de bloco não existe mais.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Estudo' })).toBeNull())
  })
})

describe('repetir semana passada', () => {
  const anterior = copia(PASSADA, { a: { detail: 'Prova', done: true, actualMinutes: 200 } })
  const repetir = async () => userEvent.click(await screen.findByRole('button', { name: 'Repetir semana passada' }))

  it('"Repetir semana passada" some quando já há bloco feito e pede confirmação nos outros casos', async () => {
    abrir({ weeks: [copia(ATUAL), anterior] })
    await repetir()
    expect(screen.getByRole('alertdialog', { name: 'Repetir semana passada?' })).toBeInTheDocument()
    await userEvent.click(botao('Cancelar'))
    expect(replaceWeek).not.toHaveBeenCalled()

    await repetir()
    await userEvent.click(botao('Repetir semana'))
    const quarta = await dia('Quarta, 23')
    expect(await within(quarta).findByText(/Prova/)).toBeInTheDocument()
    await waitFor(() => expect(guardada(ATUAL)?.blocks[0].detail).toBe('Prova'))
    const novos = guardada(ATUAL)!.blocks
    expect(novos).toHaveLength(3)
    expect(novos.every((b) => !b.done && b.actualMinutes === null && !b.id.includes('@'))).toBe(true)
    expect(guardada(PASSADA)).toEqual(anterior)

    await userEvent.click(marca(quarta, /^Treino/))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Repetir semana passada' })).toBeNull())
  })

  it('bloco marcado em outro aparelho: a troca é recusada, com o motivo, e nada se perde', async () => {
    abrir({ weeks: [copia(ATUAL), anterior] })
    await repetir()
    const marcada = copia(ATUAL, { b: { done: true, actualMinutes: 90 } })
    bank.weeks = [marcada, anterior]
    await userEvent.click(botao('Repetir semana'))
    expect(await screen.findByText('Essa semana já tem bloco feito, então ela fica como está.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    const quarta = await dia('Quarta, 23')
    await waitFor(() => expect(marca(quarta, /^Treino/)).toBeChecked())
    expect(within(quarta).queryByText(/Prova/)).toBeNull()
    expect(guardada(ATUAL)).toEqual(marcada)
  })
})

describe('sem rotina base', () => {
  it('sem rotina base, a Agenda convida a montá-la', async () => {
    abrir({ base: [] })
    expect(await screen.findByText('Monte sua rotina base: a semana se repete sozinha.')).toBeInTheDocument()
    expect(ensureWeekCopy).not.toHaveBeenCalled()
    await userEvent.click(botao('Montar rotina base'))
    expect(screen.getByRole('heading', { level: 1, name: 'Rotina base' })).toBeInTheDocument()
  })

  it('ainda dá para adicionar um bloco avulso, e a semana passa a aparecer', async () => {
    abrir({ base: [] })
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar bloco' }))
    const nova = within(folha('Novo bloco')!)
    await userEvent.click(nova.getByRole('button', { name: 'Treino' }))
    await userEvent.click(nova.getByRole('button', { name: 'Adicionar bloco' }))
    expect(await within(await dia('Quarta, 23')).findByText('Treino')).toBeInTheDocument()
    expect(guardada(ATUAL)?.blocks).toHaveLength(1)
  })
})

it('mostra as tarefas que vencem na semana, e concluir tira da lista', async () => {
  tarefas = [['Lista 4', '2026-12-23'], ['Artigo', '2026-12-27'], ['Depois', '2026-12-30'], ['Um dia', null]].map(([title, due]) => ({
    id: title!, title: title!, due, createdAt: '2026-12-01T10:00:00.000Z', completedOn: null,
  }))
  abrir({ weeks: [copia(ATUAL)] })
  expect(await screen.findByRole('heading', { name: 'Tarefas que vencem nela' })).toBeInTheDocument()
  expect(screen.getByText('Artigo')).toBeInTheDocument()
  expect(screen.queryByText('Depois')).toBeNull()
  expect(screen.queryByText('Um dia')).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: /^Lista 4/ }))
  await waitFor(() => expect(screen.queryByText('Lista 4')).toBeNull())
  expect(screen.getByText('Tarefa concluída.')).toBeInTheDocument()
})

it('pelo topo se chega à rotina base e aos tipos', async () => {
  abrir({ weeks: [copia(ATUAL)] })
  await dia('Quarta, 23')
  await userEvent.click(botao('Rotina base e tipos'))
  expect(screen.getByRole('heading', { level: 1, name: 'Rotina base' })).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Tipos de bloco' })).toBeInTheDocument()
})

it('semana sem internet: dá para marcar, editar exige conexão', async () => {
  abrir()
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem internet, dá para marcar os blocos. Para editar a semana, conecte-se à internet.')
})

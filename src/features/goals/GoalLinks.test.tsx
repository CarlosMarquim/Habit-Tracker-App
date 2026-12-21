// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/router'
import { ensureWeekCopy, getStoredWeek } from '../../data/agenda'
import { listGoals, saveGoal, updateGoal } from '../../data/goals'
import type { StoredWeek } from '../../domain/agenda'
import type { Goal } from '../../domain/goals'
import { bloco, mockWeeks, resetBank, semana, tipo } from '../../test/agendaBank'
import { goalBank, meta, mockGoals } from '../../test/goalBank'
import { renderApp } from '../../test/render'
import { useCarryOver, type CarryOver } from './useGoalLinks'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/goals', async (original) => ({
  ...(await original<typeof import('../../data/goals')>()),
  listGoals: vi.fn(),
  listChildGoals: vi.fn(),
  saveGoal: vi.fn(),
  updateGoal: vi.fn(),
  deleteGoal: vi.fn(),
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

const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'
const PASSADA = '2026-12-14'
const ATUAL = '2026-12-21'

const doMes = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { layer: 'month', period: '2026-12', ...extra })
const doAno = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { layer: 'year', period: '2026', ...extra })
const passada = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { period: PASSADA, ...extra })
const horas = (extra: Partial<Goal> = {}) => meta('h', 'Estudar', { target: 40, unit: null, autoMode: 'hours', linkedTypeIds: ['fac'], ...extra })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 9) }) // quarta
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(goals: Goal[], { camada = 'semana', weeks = [] as StoredWeek[] } = {}) {
  resetBank({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')], weeks })
  mockWeeks()
  mockGoals(goals)
  return renderApp(<AppRoutes />, {
    route: `/metas?camada=${camada}`,
    seed: [[['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['habits'], []], [['tasks'], []]],
  })
}

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const folha = () => within(screen.getByRole('dialog'))
const fechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
const camada = (name: string) => userEvent.click(screen.getByRole('radio', { name }))
const patches = () => vi.mocked(updateGoal).mock.calls.map(([, id, patch]) => [id, patch])
const salvar = () => userEvent.click(folha().getByRole('button', { name: 'Salvar' }))
async function editar(titulo: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Editar ${titulo}` }))
}
const abrirMaes = async () => userEvent.click(await folha().findByRole('button', { name: /Meta-mãe/ }))
const maes = () => within(screen.getByRole('radiogroup', { name: 'Meta-mãe' })).getAllByRole('radio').map((option) => option.textContent)
const escolher = (name: string | RegExp) => userEvent.click(within(screen.getByRole('radiogroup', { name: 'Meta-mãe' })).getByRole('radio', { name }))
const ligadas = async () =>
  within(await screen.findByRole('list', { name: 'Ligadas a esta meta' })).getAllByRole('listitem').map((item) => item.textContent)
const cartao = () => screen.queryByText(/^Trazer a/)
const trazer = () => userEvent.click(botao('Trazer'))
const daSemana = (period = ATUAL) => goalBank.goals.filter((g) => g.layer === 'week' && g.period === period)

describe('meta-mãe', () => {
  it('meta da semana de 28/12 pode ligar a metas de dezembro, janeiro, 2026 e 2027', async () => {
    abrir([
      doMes('m0', 'De novembro', { period: '2026-11' }), doMes('m1', 'De dezembro'), doMes('m2', 'De janeiro', { period: '2027-01' }),
      doAno('a1', 'De 2026'), doAno('a2', 'De 2027', { period: '2027' }), meta('s', 'Da semana', { period: '2026-12-28' }),
    ])
    await userEvent.click(await screen.findByRole('button', { name: 'Próximo período' }))
    await editar('Da semana')
    await abrirMaes()
    expect(maes()).toEqual(['Nenhuma', 'De dezembroDezembro', 'De janeiroJaneiro de 2027', 'De 20262026', 'De 20272027'])
    await escolher(/De janeiro/)
    expect(botao('Meta-mãe: De janeiro')).toHaveAttribute('aria-expanded', 'false')
    expect(botao('Meta-mãe: De janeiro')).toHaveFocus()
    await salvar()
    await fechou()
    expect(patches()).toEqual([['s', { parentId: 'm2' }]])
    expect(await screen.findByText('Ligada a: De janeiro')).toBeInTheDocument()
  })

  it('meta do ano não mostra Meta-mãe', async () => {
    abrir([doAno('a', 'Treinos no ano'), doMes('m', 'Ler 2 livros')], { camada: 'mes' })
    await editar('Ler 2 livros')
    expect(await folha().findByRole('button', { name: /Meta-mãe/ })).toBeInTheDocument()
    await userEvent.click(folha().getByRole('radio', { name: 'Ano' }))
    expect(folha().queryByText(/meta-mãe/i)).toBeNull()
  })

  it('criar com meta-mãe: a nova já aparece entre as ligadas dela', async () => {
    abrir([doMes('m', 'Ler 2 livros')], { camada: 'mes' })
    await screen.findByText('Ler 2 livros')
    await camada('Semana')
    await screen.findByText(/^Nenhuma meta/)
    await userEvent.click(screen.getAllByRole('button', { name: 'Criar meta' })[0])
    await userEvent.type(folha().getByRole('textbox', { name: 'Título' }), 'Ler 100 páginas')
    await abrirMaes()
    await escolher(/Ler 2 livros/)
    await userEvent.click(folha().getByRole('button', { name: 'Criar meta' }))
    await fechou()
    expect(daSemana()).toMatchObject([{ title: 'Ler 100 páginas', parentId: 'm' }])
    await camada('Mês')
    expect(await ligadas()).toEqual(['Ler 100 páginasEm aberto'])
  })

  it('trocar de camada solta a ligação que deixou de valer e avisa; voltar atrás a mantém', async () => {
    abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' })])
    await editar('Ler 100 páginas')
    expect(await folha().findByRole('button', { name: 'Meta-mãe: Ler 2 livros' })).toBeInTheDocument()
    await userEvent.click(folha().getByRole('radio', { name: 'Mês' }))
    const aviso = '“Ler 2 livros” não pode ser a meta-mãe aqui. Ao salvar, a meta fica sem ligação.'
    expect(await folha().findByText(aviso)).toBeInTheDocument()
    await userEvent.click(folha().getByRole('radio', { name: 'Semana' }))
    expect(folha().queryByText(aviso)).toBeNull()
    expect(folha().getByRole('button', { name: 'Meta-mãe: Ler 2 livros' })).toBeInTheDocument()
    await userEvent.click(folha().getByRole('radio', { name: 'Ano' }))
    expect(folha().getByText(aviso)).toBeInTheDocument()
    await salvar()
    await fechou()
    expect(patches()).toEqual([['s', { layer: 'year', period: '2026', parentId: null }]])
  })

  it('trocar de camada mantém a ligação que ainda vale, sem regravá-la', async () => {
    abrir([doAno('a', 'Treinos no ano'), meta('s', 'Treinos', { parentId: 'a' })])
    await editar('Treinos')
    await userEvent.click(folha().getByRole('radio', { name: 'Mês' }))
    expect(await folha().findByRole('button', { name: 'Meta-mãe: Treinos no ano' })).toBeInTheDocument()
    await salvar()
    await fechou()
    expect(patches()).toEqual([['s', { layer: 'month', period: '2026-12' }]])
  })

  it('uma meta não pode ser mãe dela mesma ao descer de camada', async () => {
    abrir([doAno('a', 'Ler 12 livros'), doAno('b', 'Treinar')], { camada: 'ano' })
    await editar('Ler 12 livros')
    await userEvent.click(folha().getByRole('radio', { name: 'Mês' }))
    await abrirMaes()
    expect(maes()).toEqual(['Nenhuma', 'Treinar2026'])
  })

  it('meta-mãe apagada em outro aparelho: diz o motivo, e salvar de novo cria sem ligação', async () => {
    abrir([doMes('m', 'Ler 2 livros')])
    await screen.findByText(/^Nenhuma meta/)
    await userEvent.click(screen.getAllByRole('button', { name: 'Criar meta' })[0])
    await userEvent.type(folha().getByRole('textbox', { name: 'Título' }), 'Ler')
    await abrirMaes()
    await escolher(/Ler 2 livros/)
    goalBank.goals = []
    const criar = () => userEvent.click(folha().getByRole('button', { name: 'Criar meta' }))
    await criar()
    expect(await screen.findByText('A meta-mãe foi apagada em outro aparelho.')).toBeInTheDocument()
    await waitFor(() => expect(folha().queryByRole('button', { name: /Ler 2 livros/ })).toBeNull())
    await criar()
    await fechou()
    expect(daSemana()).toMatchObject([{ title: 'Ler', parentId: null }])
  })
})

describe('ligadas a esta meta', () => {
  const feito = (weekStart: string, actualMinutes: number): StoredWeek => {
    const week = semana(weekStart, true)
    return { ...week, blocks: week.blocks.map((b) => ({ ...b, actualMinutes })) }
  }

  it('a meta-mãe lista as ligadas com "Em aberto", "Concluída" ou "28 / 40 h"', async () => {
    abrir(
      [
        doMes('m', 'Dezembro forte'), horas({ parentId: 'm' }), horas({ id: 'h2', title: 'Faculdade', target: 1, parentId: 'm' }),
        meta('c', 'Ler o livro', { kind: 'check', target: null, unit: null, parentId: 'm' }),
        meta('d', 'Entregar a lista', { kind: 'check', target: null, unit: null, done: true, parentId: 'm' }),
      ],
      { camada: 'mes', weeks: [feito(ATUAL, 28 * 60)] },
    )
    expect(await ligadas()).toEqual(['Entregar a listaConcluída', 'Estudar28 / 40 h', 'FaculdadeConcluída', 'Ler o livroEm aberto'])
    expect(vi.mocked(getStoredWeek).mock.calls.filter(([, start]) => start === ATUAL)).toHaveLength(1)
  })

  it('cada ligada soma os blocos da semana dela, e as de título igual dizem o período', async () => {
    abrir([doMes('m', 'Dezembro forte'), horas({ parentId: 'm' }), horas({ id: 'h0', period: PASSADA, parentId: 'm' })], {
      camada: 'mes',
      weeks: [feito(PASSADA, 90), feito(ATUAL, 60)],
    })
    expect(await ligadas()).toEqual(['Estudar (14 a 20 de dezembro)1,5 / 40 h', 'Estudar (21 a 27 de dezembro)1 / 40 h'])
    expect(ensureWeekCopy).not.toHaveBeenCalled()
  })

  it('mudar o progresso, a meta-mãe ou apagar a ligada aparece na lista da mãe', async () => {
    abrir([doMes('m1', 'Correr no mês'), doMes('m2', 'Nadar no mês'), meta('s', 'Treinos', { parentId: 'm1' })], { camada: 'mes' })
    expect(await ligadas()).toEqual(['Treinos0 / 5 vezes'])
    await camada('Semana')
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar progresso de Treinos' }))
    await userEvent.click(botao('Mais 1'))
    await userEvent.click(botao('Salvar progresso'))
    await fechou()
    await editar('Treinos')
    await abrirMaes()
    await escolher(/Nadar no mês/)
    await salvar()
    await fechou()
    await camada('Mês')
    expect(await ligadas()).toEqual(['Treinos1 / 5 vezes'])
    const nadar = botao('Editar Nadar no mês').closest('section')!
    expect(within(nadar).getByText('Treinos')).toBeInTheDocument()
  })

  it('apagar a meta-mãe avisa que as ligadas ficam, e elas perdem a ligação', async () => {
    abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' })])
    expect(await screen.findByText('Ligada a: Ler 2 livros')).toBeInTheDocument()
    await camada('Mês')
    await ligadas()
    await editar('Ler 2 livros')
    await userEvent.click(folha().getByRole('button', { name: 'Apagar meta' }))
    const pergunta = within(await screen.findByRole('alertdialog'))
    expect(pergunta.getByText(/As metas ligadas a ela continuam, sem a ligação\./)).toBeInTheDocument()
    await userEvent.click(pergunta.getByRole('button', { name: 'Apagar meta' }))
    await fechou()
    await camada('Semana')
    expect(await screen.findByText('Ler 100 páginas')).toBeInTheDocument()
    expect(screen.queryByText(/^Ligada a/)).toBeNull()
  })

  it('se a meta-mãe desce de camada, a ligação que não vale mais some dos dois lados', async () => {
    abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' })], { camada: 'mes' })
    await ligadas()
    await editar('Ler 2 livros')
    await userEvent.click(folha().getByRole('radio', { name: 'Semana' }))
    await salvar()
    await fechou()
    expect(await screen.findByText('Ler 100 páginas')).toBeInTheDocument()
    expect(screen.queryByText(/^Ligad/)).toBeNull()
  })
})

describe('trazer as pendentes', () => {
  it('"Trazer as 3 pendentes da semana passada" cria três metas zeradas e o cartão some; com uma, "Trazer a pendente…"', async () => {
    abrir([
      passada('1', 'Treinos', { manualProgress: 3 }), passada('2', 'Ler', { kind: 'check', target: null, unit: null }),
      passada('3', 'Páginas', { target: null, manualProgress: 86 }), passada('4', 'Feita', { manualProgress: 5 }),
      doMes('m', 'Do mês passado', { period: '2026-11' }), doAno('a', 'Do ano passado', { period: '2025' }),
    ])
    expect(await screen.findByText('Trazer as 3 pendentes da semana passada')).toBeInTheDocument()
    await trazer()
    await waitFor(() => expect(daSemana()).toHaveLength(3))
    expect(cartao()).toBeNull()
    expect(daSemana().map((g) => [g.title, g.manualProgress, g.done])).toEqual([['Ler', 0, false], ['Páginas', 0, false], ['Treinos', 0, false]])
    expect(new Set(goalBank.goals.map((g) => g.id)).size).toBe(9)
    expect(daSemana(PASSADA)).toHaveLength(4)
    expect(await screen.findByText('0 / 5 vezes')).toBeInTheDocument()

    await camada('Mês')
    expect(await screen.findByText('Trazer a pendente do mês passado')).toBeInTheDocument()
    await camada('Ano')
    expect(await screen.findByText('Trazer a pendente do ano passado')).toBeInTheDocument()
  })

  it('meta automática que bateu o alvo na semana passada não aparece como pendente', async () => {
    let chegou = (_week: StoredWeek | null) => {}
    abrir([horas({ period: PASSADA, target: 1 }), passada('t', 'Treinos')])
    // Refaz a leitura para a semana passada demorar mais que as metas.
    vi.mocked(getStoredWeek).mockImplementation((_db, start) =>
      start === PASSADA ? new Promise((resolve) => (chegou = resolve)) : Promise.resolve(null),
    )
    await screen.findByText(/^Nenhuma meta/)
    await waitFor(() => expect(getStoredWeek).toHaveBeenCalledWith(expect.anything(), PASSADA))
    expect(cartao()).toBeNull()
    await act(async () => chegou(semana(PASSADA, true)))
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    expect(ensureWeekCopy).not.toHaveBeenCalled()
  })

  it('com dado velho no aparelho, espera a releitura antes de oferecer', async () => {
    const { queryClient } = abrir([passada('t', 'Treinos', { manualProgress: 5 })])
    await screen.findByText(/^Nenhuma meta/)
    await camada('Mês')
    await screen.findByText(/^Nenhuma meta/)
    // Outro aparelho concluiu; aqui o cache ainda diz que falta, e já venceu.
    queryClient.setQueryData(['goals', 'week', PASSADA], [passada('t', 'Treinos')])
    await queryClient.invalidateQueries({ queryKey: ['goals', 'week', PASSADA], refetchType: 'none' })
    let chegou = (_goals: Goal[]) => {}
    vi.mocked(listGoals).mockImplementation(() => new Promise((resolve) => (chegou = resolve)))
    await camada('Semana')
    expect(await screen.findByText(/^Nenhuma meta/)).toBeInTheDocument()
    expect(cartao()).toBeNull()
    await act(async () => chegou(goalBank.goals))
    expect(cartao()).toBeNull()
  })

  it('se uma das metas falhar, tentar de novo não duplica as que já vieram', async () => {
    abrir([passada('1', 'A'), passada('2', 'B'), passada('3', 'C')])
    await screen.findByText('Trazer as 3 pendentes da semana passada')
    vi.mocked(saveGoal).mockImplementationOnce(vi.mocked(saveGoal).getMockImplementation()!).mockRejectedValueOnce(new Error('sem rede'))
    await trazer()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    expect(daSemana().map((g) => g.title)).toEqual(['A', 'C'])
    await trazer()
    await waitFor(() => expect(daSemana().map((g) => g.title)).toEqual(['A', 'C', 'B']))
    expect(cartao()).toBeNull()
    const ids = vi.mocked(saveGoal).mock.calls.filter(([, g]) => g.title === 'B').map(([, g]) => g.id)
    expect(ids).toHaveLength(2)
    expect(ids[1]).toBe(ids[0])
  })

  it('dois toques seguidos trazem uma vez só', async () => {
    abrir([passada('1', 'A')])
    await screen.findByText('Trazer a pendente da semana passada')
    const alvo = botao('Trazer')
    act(() => {
      alvo.click()
      alvo.click()
    })
    await waitFor(() => expect(daSemana()).toHaveLength(1))
    expect(saveGoal).toHaveBeenCalledTimes(1)
  })

  it('chamar `bring` de novo antes de terminar não grava outra vez', async () => {
    resetBank()
    mockWeeks()
    mockGoals([passada('1', 'A')])
    let carry: CarryOver | null = null
    function Sonda() {
      carry = useCarryOver('week', ATUAL)
      return <p>{carry.candidates.length} para trazer</p>
    }
    renderApp(<Sonda />)
    await screen.findByText('1 para trazer')
    await act(async () => {
      await Promise.all([carry!.bring(), carry!.bring()])
    })
    expect(saveGoal).toHaveBeenCalledTimes(1)
  })

  it('o que outro aparelho já trouxe não vem de novo, mesmo com a tela desatualizada', async () => {
    abrir([passada('1', 'A'), passada('2', 'B')])
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    goalBank.goals = [...goalBank.goals, meta('x', 'A')]
    await trazer()
    await waitFor(() => expect(daSemana().map((g) => g.title)).toEqual(['A', 'B']))
    expect(saveGoal).toHaveBeenCalledTimes(1)
  })

  it('gravou mas a resposta se perdeu, e depois mudou de nome: trazer de novo não passa por cima dela', async () => {
    abrir([passada('1', 'A')])
    await screen.findByText('Trazer a pendente da semana passada')
    vi.mocked(saveGoal).mockImplementationOnce(async (_db, goal) => {
      goalBank.goals = [...goalBank.goals, { ...goal, title: 'A2', manualProgress: 4 }]
      throw new Error('resposta perdida')
    })
    await trazer()
    expect(await screen.findByText('A2')).toBeInTheDocument()
    await trazer()
    await waitFor(() => expect(daSemana().map((g) => [g.title, g.manualProgress])).toEqual([['A2', 4], ['A', 0]]))
  })

  it('a cópia que ficou sem os tipos ligados é consertada, sem criar outra', async () => {
    abrir([horas({ period: PASSADA }), horas({ id: 'x', linkedTypeIds: [] })])
    await screen.findByText('Trazer a pendente da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana()).toMatchObject([{ id: 'x', linkedTypeIds: ['fac'] }]))
  })

  it('a ligação com a meta-mãe só vem se ela ainda cobre o período novo', async () => {
    vi.setSystemTime(new Date(2027, 0, 6, 9)) // semana de 4/1; a passada é a de 28/12
    abrir([
      doMes('dez', 'Dezembro'), doMes('jan', 'Janeiro', { period: '2027-01' }),
      passada('1', 'A', { period: '2026-12-28', parentId: 'dez' }), passada('2', 'B', { period: '2026-12-28', parentId: 'jan' }),
    ])
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana('2027-01-04').map((g) => g.parentId)).toEqual([null, 'jan']))
  })

  it('o cartão só aparece no período atual', async () => {
    abrir([passada('1', 'A'), meta('2', 'B')])
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    await userEvent.click(botao('Próximo período'))
    expect(await screen.findByText(/^Nenhuma meta/)).toBeInTheDocument()
    expect(cartao()).toBeNull()
    await userEvent.click(botao('Período anterior'))
    await userEvent.click(botao('Período anterior'))
    expect(await screen.findByText('A')).toBeInTheDocument()
    expect(cartao()).toBeNull()
  })
})

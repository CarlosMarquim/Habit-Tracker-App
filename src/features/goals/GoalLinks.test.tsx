// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/router'
import { BlockTypeGoneError, ensureWeekCopy, getStoredWeek, updateWeekBlock } from '../../data/agenda'
import { deleteGoal, listChildGoals, listGoals, saveGoal, updateGoal } from '../../data/goals'
import type { StoredWeek } from '../../domain/agenda'
import type { Goal } from '../../domain/goals'
import { bank, bloco, mockWeeks, resetBank, semana, tipo } from '../../test/agendaBank'
import { goalBank, meta, mockGoals } from '../../test/goalBank'
import { stableId } from '../../lib/id'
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

const NAO_CARREGOU = 'Não foi possível carregar.'
const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'
const PASSADA = '2026-12-14'
const ATUAL = '2026-12-21'

const doMes = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { layer: 'month', period: '2026-12', ...extra })
const doAno = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { layer: 'year', period: '2026', ...extra })
const passada = (id: string, title: string, extra: Partial<Goal> = {}) => meta(id, title, { period: PASSADA, ...extra })
const horas = (extra: Partial<Goal> = {}) => meta('h', 'Estudar', { target: 40, unit: null, autoMode: 'hours', linkedTypeIds: ['fac'], ...extra })

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 9) }) // quarta
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** `antes` mexe no banco depois de montado e antes de a tela ler. */
function abrir(goals: Goal[], { camada = 'semana', weeks = [] as StoredWeek[], antes = () => {} } = {}) {
  resetBank({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')], weeks })
  mockWeeks()
  mockGoals(goals)
  antes()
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
let voltarLeitura = () => {}
/** Faz a leitura das metas de um período falhar até `voltarLeitura()`. */
function falharLeitura(layer: string, period: string) {
  const real = vi.mocked(listGoals).getMockImplementation()!
  vi.mocked(listGoals).mockImplementation((db, l, p) => (l === layer && p === period ? Promise.reject(new Error('sem rede')) : real(db, l, p)))
  voltarLeitura = () => vi.mocked(listGoals).mockImplementation(real)
}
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

  it('mãe escolhida nesta folha que deixa de valer ao trocar a camada também tem aviso', async () => {
    abrir([doMes('m', 'Ler 2 livros'), doMes('c', 'Capítulos')], { camada: 'mes' })
    await editar('Capítulos')
    await userEvent.click(folha().getByRole('radio', { name: 'Semana' }))
    await abrirMaes()
    await escolher(/Ler 2 livros/)
    await userEvent.click(folha().getByRole('radio', { name: 'Mês' }))
    expect(await folha().findByText(/^“Ler 2 livros” não pode ser a meta-mãe aqui/)).toBeInTheDocument()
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
    expect(pergunta.getByText(/A meta ligada a ela continua, sem a ligação\./)).toBeInTheDocument()
    await userEvent.click(pergunta.getByRole('button', { name: 'Apagar meta' }))
    await fechou()
    await camada('Semana')
    expect(await screen.findByText('Ler 100 páginas')).toBeInTheDocument()
    expect(screen.queryByText(/^Ligada a/)).toBeNull()
  })

  it('se a meta-mãe desce de camada, avisa quantas perdem a ligação e desfaz a de cada uma', async () => {
    abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' }), meta('t', 'Ler 50 páginas', { parentId: 'm' })], { camada: 'mes' })
    await ligadas()
    await editar('Ler 2 livros')
    await userEvent.click(folha().getByRole('radio', { name: 'Ano' }))
    expect(folha().queryByText(/perdem a ligação/)).toBeNull()
    await userEvent.click(folha().getByRole('radio', { name: 'Semana' }))
    expect(folha().getByText('Ao salvar, 2 metas ligadas a esta perdem a ligação.')).toBeInTheDocument()
    await salvar()
    await fechou()
    expect(await screen.findByText('Ler 100 páginas')).toBeInTheDocument()
    expect(screen.queryByText(/^Ligad/)).toBeNull()
    expect(goalBank.goals.map((g) => g.parentId)).toEqual([null, null, null])
  })

  it('sem conseguir ler as ligadas, não troca a mãe de camada calado', async () => {
    abrir([doMes('m', 'Ler 2 livros')], { camada: 'mes', antes: () => vi.mocked(listChildGoals).mockRejectedValue(new Error('sem rede')) })
    await editar('Ler 2 livros')
    await userEvent.click(folha().getByRole('radio', { name: 'Semana' }))
    await salvar()
    expect(folha().getByText('Não deu para conferir as metas ligadas. Tente de novo.')).toBeInTheDocument()
    expect(updateGoal).not.toHaveBeenCalled()
  })

  it('ligação que já estava inválida no banco: a folha da ligada avisa e a desfaz ao salvar', async () => {
    abrir([meta('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' })])
    await editar('Ler 100 páginas')
    expect(await folha().findByText('“Ler 2 livros” não pode ser a meta-mãe aqui. Ao salvar, a meta fica sem ligação.')).toBeInTheDocument()
    await salvar()
    await fechou()
    expect(patches()).toEqual([['s', { parentId: null }]])
  })

  it('mãe criada agora em outro aparelho não é tomada por inválida', async () => {
    const { queryClient } = abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Ler 100 páginas', { parentId: 'm' })])
    await screen.findByText('Ligada a: Ler 2 livros')
    act(() => queryClient.setQueryData(['goals', 'month', '2026-12'], []))
    await editar('Ler 100 páginas')
    expect(await folha().findByRole('button', { name: 'Meta-mãe: Ler 2 livros' })).toBeInTheDocument()
    expect(folha().queryByText(/não pode ser a meta-mãe/)).toBeNull()
  })

  it('apagar conta só as ligações que valem', async () => {
    abrir([doMes('m', 'Ler 2 livros'), meta('s', 'Longe', { period: '2026-11-02', parentId: 'm' })], { camada: 'mes' })
    await editar('Ler 2 livros')
    await userEvent.click(folha().getByRole('button', { name: 'Apagar meta' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('“Ler 2 livros” sai da lista e não volta.')
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('ligada')
  })

  it('marcar um bloco soma na ligada que a mãe lista', async () => {
    abrir([doMes('m', 'Dezembro forte'), horas({ parentId: 'm' })], { camada: 'mes', weeks: [semana(ATUAL)] })
    expect(await ligadas()).toEqual(['Estudar0 / 40 h'])
    await userEvent.click(screen.getByRole('link', { name: 'Agenda' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Faculdade/ }))
    await waitFor(() => expect(updateWeekBlock).toHaveBeenCalled())
    await userEvent.click(screen.getByRole('link', { name: 'Metas' }))
    await camada('Mês')
    expect(await ligadas()).toEqual(['Estudar1 / 40 h'])
  })

  it('uma semana que não carregou não esconde as outras ligadas, e dá para tentar de novo', async () => {
    let real: NonNullable<ReturnType<ReturnType<typeof vi.mocked<typeof getStoredWeek>>['getMockImplementation']>>
    const falhar = () => {
      real = vi.mocked(getStoredWeek).getMockImplementation()!
      vi.mocked(getStoredWeek).mockImplementation((db, start) => (start === PASSADA ? Promise.reject(new Error('sem rede')) : real(db, start)))
    }
    abrir(
      [doMes('m', 'Dezembro forte'), horas({ parentId: 'm' }), horas({ id: 'h0', title: 'Projeto', period: PASSADA, parentId: 'm' })],
      { camada: 'mes', weeks: [feito(PASSADA, 90), feito(ATUAL, 60)], antes: falhar },
    )
    await screen.findByText('Não carregou')
    expect(await ligadas()).toEqual(['ProjetoNão carregouTentar de novo', 'Estudar1 / 40 h'])
    vi.mocked(getStoredWeek).mockImplementation(real!)
    await userEvent.click(botao('Tentar de novo: Projeto'))
    await waitFor(async () => expect(await ligadas()).toEqual(['Projeto1,5 / 40 h', 'Estudar1 / 40 h']))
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

  it('a cópia tem o id que qualquer aparelho calcularia, e é gravada sem passar por cima de uma existente', async () => {
    abrir([passada('1', 'A')])
    await screen.findByText('Trazer a pendente da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana()).toHaveLength(1))
    expect(vi.mocked(saveGoal).mock.calls[0][1].id).toBe(stableId('carry', '1', '2026-12-21'))
    expect(vi.mocked(saveGoal).mock.calls[0][2]).toEqual({ carried: true })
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
    renderApp(<Sonda />, { seed: [[['profile'], { id: 'u1', name: 'Ana', theme: 'system' }]] })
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

  it('gravou mas a resposta se perdeu, e depois mudou de nome: não passa por cima dela nem traz outra', async () => {
    abrir([passada('1', 'A')])
    await screen.findByText('Trazer a pendente da semana passada')
    vi.mocked(saveGoal).mockImplementationOnce(async (_db, goal) => {
      goalBank.goals = [...goalBank.goals, { ...goal, title: 'A2', manualProgress: 4 }]
      throw new Error('resposta perdida')
    })
    await trazer()
    expect(await screen.findByText('A2')).toBeInTheDocument()
    await waitFor(() => expect(cartao()).toBeNull())
    expect(daSemana().map((g) => [g.title, g.manualProgress])).toEqual([['A2', 4]])
  })

  it('a cópia que ficou sem os tipos recebe só as ligações: o progresso fica e nada é apagado', async () => {
    abrir([horas({ period: PASSADA }), horas({ id: 'x', linkedTypeIds: [], manualProgress: 7 })])
    await screen.findByText('Trazer a pendente da semana passada')
    vi.mocked(updateGoal).mockRejectedValueOnce(new Error('sem rede'))
    await trazer()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(daSemana()).toMatchObject([{ id: 'x', manualProgress: 7 }])
    await trazer()
    await waitFor(() => expect(daSemana()).toMatchObject([{ id: 'x', linkedTypeIds: ['fac'], manualProgress: 7 }]))
    expect(patches()).toEqual([['x', { linkedTypeIds: ['fac'] }], ['x', { linkedTypeIds: ['fac'] }]])
    expect(saveGoal).not.toHaveBeenCalled()
    expect(deleteGoal).not.toHaveBeenCalled()
    await waitFor(() => expect(cartao()).toBeNull())
  })

  it('origem pela metade: vem uma vez, e o cartão não volta nem zera o progresso da cópia', async () => {
    abrir([horas({ period: PASSADA, linkedTypeIds: [] })])
    await screen.findByText('Trazer a pendente da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana()).toHaveLength(1))
    expect(await screen.findByText('Estudar')).toBeInTheDocument()
    expect(cartao()).toBeNull()
    expect(saveGoal).toHaveBeenCalledTimes(1)
  })

  it('meta da própria pessoa com o mesmo título, sem contar maiúsculas e espaços, não é tocada nem oferecida', async () => {
    abrir([horas({ period: PASSADA }), meta('x', ' ESTUDAR ', { manualProgress: 3 }), passada('t', 'Treinos')])
    await screen.findByText('Trazer a pendente da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana()).toHaveLength(2))
    expect(daSemana()[0]).toMatchObject({ id: 'x', manualProgress: 3, linkedTypeIds: [] })
    expect(updateGoal).not.toHaveBeenCalled()
  })

  it('duas pendentes de título igual vêm as duas, mesmo se uma falhar antes', async () => {
    abrir([passada('1', 'Ler'), passada('2', 'Ler', { target: 9 })])
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    vi.mocked(saveGoal).mockImplementationOnce(vi.mocked(saveGoal).getMockImplementation()!).mockRejectedValueOnce(new Error('sem rede'))
    await trazer()
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    await trazer()
    await waitFor(() => expect(daSemana().map((g) => g.target)).toEqual([5, 9]))
  })

  it('trazida e depois renomeada ou apagada, não é oferecida de novo, nem reabrindo o app', async () => {
    const primeira = abrir([passada('1', 'A'), passada('2', 'B')])
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    await trazer()
    await waitFor(() => expect(daSemana()).toHaveLength(2))
    const depois = [...daSemana(PASSADA), { ...daSemana()[0], title: 'Outro nome' }]
    primeira.unmount()
    abrir(depois)
    expect(await screen.findByText('Outro nome')).toBeInTheDocument()
    expect(cartao()).toBeNull()
  })

  it('"Agora não" dispensa as listadas neste aparelho, mesmo sem armazenamento; em outra conta elas aparecem', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio')
    })
    const antes = [passada('n1', 'A'), passada('n2', 'B')]
    const primeira = abrir(antes)
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    await userEvent.click(botao('Agora não'))
    expect(cartao()).toBeNull()
    expect(saveGoal).not.toHaveBeenCalled()
    primeira.unmount()
    const segunda = abrir([...antes, passada('n3', 'C')])
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    act(() => segunda.queryClient.setQueryData(['profile'], { id: 'u2', name: 'Bia', theme: 'system' }))
    expect(await screen.findByText('Trazer as 3 pendentes da semana passada')).toBeInTheDocument()
  })

  it('sem conseguir ler o período anterior, diz isso e deixa tentar de novo', async () => {
    abrir([passada('1', 'A'), meta('2', 'B')], { antes: () => falharLeitura('week', PASSADA) })
    expect(await screen.findByText(NAO_CARREGOU)).toBeInTheDocument()
    expect(screen.getByText('B')).toBeInTheDocument()
    voltarLeitura()
    await userEvent.click(botao('Tentar de novo'))
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    expect(screen.queryByText(NAO_CARREGOU)).toBeNull()
  })

  it('se o período aberto também falha, o erro aparece uma vez só', async () => {
    abrir([passada('1', 'A')], { antes: () => vi.mocked(listGoals).mockRejectedValue(new Error('sem rede')) })
    expect(await screen.findByText(NAO_CARREGOU)).toBeInTheDocument()
    await act(async () => {})
    expect(screen.getAllByText(NAO_CARREGOU)).toHaveLength(1)
  })

  it('sem conseguir ler as metas-mãe, diz isso', async () => {
    abrir([meta('2', 'B', { parentId: 'm' }), doMes('m', 'Mãe')], { antes: () => falharLeitura('month', '2026-12') })
    expect(await screen.findByText(NAO_CARREGOU)).toBeInTheDocument()
    voltarLeitura()
    await userEvent.click(botao('Tentar de novo'))
    expect(await screen.findByText('Ligada a: Mãe')).toBeInTheDocument()
  })

  it('com dado velho e a releitura falhando, não oferece: mostra o erro', async () => {
    const { queryClient } = abrir([passada('1', 'A')])
    await screen.findByText('Trazer a pendente da semana passada')
    falharLeitura('week', PASSADA)
    await act(() => queryClient.invalidateQueries({ queryKey: ['goals', 'week', PASSADA] }))
    expect(await screen.findByText(NAO_CARREGOU)).toBeInTheDocument()
    expect(cartao()).toBeNull()
    voltarLeitura()
    await userEvent.click(botao('Tentar de novo'))
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
  })

  it('relê o período anterior antes de copiar: a concluída não vem, e a que mudou vem como está agora', async () => {
    abrir([passada('1', 'A'), horas({ period: PASSADA, linkedTypeIds: ['fac', 'velho'] })])
    bank.types = [tipo('fac', 'Faculdade'), tipo('velho', 'Velho')]
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    // Em outro aparelho: concluiu a primeira e apagou um tipo, depois de tirá-lo da segunda.
    bank.types = [tipo('fac', 'Faculdade')]
    goalBank.goals = [passada('1', 'A', { manualProgress: 5 }), horas({ period: PASSADA })]
    await trazer()
    await waitFor(() => expect(daSemana()).toMatchObject([{ title: 'Estudar', linkedTypeIds: ['fac'] }]))
    await waitFor(() => expect(cartao()).toBeNull())
  })

  it('tipo apagado entre reler e gravar: diz o motivo e continua oferecendo', async () => {
    abrir([horas({ period: PASSADA })])
    await screen.findByText('Trazer a pendente da semana passada')
    bank.types = []
    await trazer()
    expect(await screen.findByText(new BlockTypeGoneError().message)).toBeInTheDocument()
    expect(await screen.findByText('Trazer a pendente da semana passada')).toBeInTheDocument()
    expect(daSemana()).toEqual([])
  })

  it('trocar de camada enquanto traz: termina o que começou, uma vez só', async () => {
    abrir([passada('1', 'A'), passada('2', 'B')])
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    const real = vi.mocked(listGoals).getMockImplementation()!
    let soltar = () => {}
    const espera = new Promise<void>((resolve) => (soltar = resolve))
    vi.mocked(listGoals).mockImplementation(async (...args) => {
      await espera
      return real(...args)
    })
    await trazer()
    await camada('Mês')
    await camada('Semana')
    // A releitura ainda não respondeu: o cartão novo oferece, e o toque não pode duplicar.
    await screen.findByText('Trazer as 2 pendentes da semana passada')
    await trazer()
    await act(async () => soltar())
    await waitFor(() => expect(daSemana().map((g) => g.title)).toEqual(['A', 'B']))
    await waitFor(() => expect(cartao()).toBeNull())
    expect(daSemana()).toHaveLength(2)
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

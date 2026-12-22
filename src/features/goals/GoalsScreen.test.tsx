// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { BlockTypeGoneError, ensureWeekCopy, updateWeekBlock } from '../../data/agenda'
import { deleteGoal, listGoals, saveGoal, updateGoal } from '../../data/goals'
import { materializeWeek } from '../../domain/agenda'
import type { Goal } from '../../domain/goals'
import { bank, bloco, mockWeeks, resetBank, tipo } from '../../test/agendaBank'
import { goalBank, meta, mockGoals } from '../../test/goalBank'
import { renderApp } from '../../test/render'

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
const estudo = (extra: Partial<Goal> = {}) => meta('h', 'Horas de estudo', { target: 4, unit: null, autoMode: 'hours', linkedTypeIds: ['est'], ...extra })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 9) }) // quarta
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(goals: Goal[] = [], { route = '/metas', banco = {} }: { route?: string; banco?: Partial<typeof bank> } = {}) {
  resetBank({
    types: [tipo('est', 'Estudo'), tipo('tre', 'Treino', 'musgo')],
    base: [
      bloco('a', 'est', { weekday: 3, start: '14:00', end: '16:00' }),
      bloco('b', 'est', { weekday: 5, start: '14:00', end: '15:00' }),
    ],
    ...banco,
  })
  mockWeeks()
  mockGoals(goals)
  return renderApp(<AppRoutes />, {
    route,
    seed: [[['profile'], { id: 'u1', name: 'Ana', theme: 'system' }], [['habits'], []], [['tasks'], []]],
  })
}

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const opcao = (name: string) => within(screen.getByRole('dialog')).getByRole('radio', { name })
const campo = (name: string) => screen.getByRole('textbox', { name })
const fechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
async function novaMeta(titulo: string) {
  await screen.findByText(/^Nenhuma meta|^Quem você/)
  await userEvent.click(screen.getAllByRole('button', { name: 'Criar meta' })[0])
  await userEvent.type(campo('Título'), titulo)
}
const criar = () => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar meta' }))
async function editar(titulo: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Editar ${titulo}` }))
}
async function trocarTexto(rotulo: string, texto: string) {
  await userEvent.clear(campo(rotulo))
  if (texto !== '') await userEvent.type(campo(rotulo), texto)
}
const salvarProgresso = () => userEvent.click(botao('Salvar progresso'))
async function ajustar(titulo: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Atualizar progresso de ${titulo}` }))
}
/** O relógio passou de domingo para segunda com o app aberto. */
function virarSemana() {
  vi.setSystemTime(new Date(2026, 11, 28, 0, 1))
  fireEvent(document, new Event('visibilitychange'))
}
const patches = () => vi.mocked(updateGoal).mock.calls.map(([, id, patch]) => [id, patch])

describe('camadas e períodos', () => {
  it('sem metas, cada camada mostra a frase da sua tela vazia', async () => {
    abrir()
    expect(await screen.findByText('Nenhuma meta nesta semana. Escolha o que precisa estar feito até domingo.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Mês' }))
    expect(await screen.findByText('Nenhuma meta neste mês. Defina o que este mês precisa entregar.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Ano' }))
    expect(await screen.findByText('Quem você vai ser quando sair da caverna? Escreva a primeira meta do ano.')).toBeInTheDocument()
  })

  it('/metas?camada=mes abre o mês atual, e as setas mudam o período', async () => {
    abrir([meta('m', 'Ler 2 livros', { layer: 'month', period: '2026-12' })], { route: '/metas?camada=mes' })
    expect(await screen.findByText('Ler 2 livros')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Mês' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(botao('Próximo período'))
    expect(screen.getByText('Janeiro de 2027')).toBeInTheDocument()
    expect(await screen.findByText(/^Nenhuma meta neste mês/)).toBeInTheDocument()
  })

  it('o progresso automático usa os blocos da semana da própria meta, sem criar cópia dela', async () => {
    const outra = '2026-12-14'
    const blocks = materializeWeek(outra, [bloco('a', 'est', { weekday: 1 })]).map((b) => ({ ...b, done: true, actualMinutes: 90 }))
    abrir([estudo({ period: outra }), estudo({ id: 'f', title: 'Estudo futuro', period: '2026-12-28' })], { banco: { weeks: [{ weekStart: outra, blocks }] } })
    await screen.findByText(/^Nenhuma meta/)
    await userEvent.click(botao('Período anterior'))
    expect(await screen.findByText('1,5 / 4 h')).toBeInTheDocument()
    expect(screen.getByText('Não concluída')).toBeInTheDocument()

    await userEvent.click(botao('Próximo período'))
    await userEvent.click(botao('Próximo período'))
    expect(await screen.findByText('Planejado: 3 h (0 h feitas e 3 h por fazer)')).toBeInTheDocument()
    expect(screen.getByText('O planejado não chega a 4 h.')).toBeInTheDocument()
    expect(ensureWeekCopy).not.toHaveBeenCalled()
  })
})

describe('virada da semana com a tela aberta', () => {
  it('a tela passa para a semana nova; quem escolheu outro período continua nele', async () => {
    abrir([meta('v', 'Treinos'), meta('n', 'Correr', { period: '2026-12-28' }), meta('m', 'Ler 2 livros', { layer: 'month', period: '2026-11' })])
    await screen.findByText('Treinos')
    virarSemana()
    expect(await screen.findByText('Correr')).toBeInTheDocument()
    expect(screen.getByText('28 de dezembro a 3 de janeiro')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Mês' }))
    await userEvent.click(botao('Período anterior'))
    vi.setSystemTime(new Date(2027, 0, 4, 9))
    fireEvent(document, new Event('visibilitychange'))
    expect(await screen.findByText('Ler 2 livros')).toBeInTheDocument()
  })

  it('a folha de progresso continua aberta com o valor, e grava na meta com que foi aberta', async () => {
    abrir([meta('t', 'Treinos')])
    await ajustar('Treinos')
    await userEvent.click(botao('+5'))
    virarSemana()
    expect(await screen.findByText(/^Nenhuma meta nesta semana/)).toBeInTheDocument()
    expect(campo('Progresso')).toHaveValue('5')
    await salvarProgresso()
    await fechou()
    expect(patches()).toEqual([['t', { manualProgress: 5 }]])
    await userEvent.click(botao('Período anterior'))
    expect(await screen.findByText('5 / 5 vezes')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('criar', () => {
  it('meta de concluir vai para a camada escolhida, e a tela mostra essa camada', async () => {
    abrir()
    await novaMeta('  Publicar o app  ')
    await userEvent.click(opcao('Mês'))
    await criar()
    await fechou()
    expect(await screen.findByText('Publicar o app')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Mês' })).toHaveAttribute('aria-checked', 'true')
    expect(goalBank.goals).toEqual([{
      id: expect.any(String), title: 'Publicar o app', layer: 'month', period: '2026-12', kind: 'check', target: null, unit: null,
      manualProgress: 0, done: false, parentId: null, linkedTypeIds: [], autoMode: null,
    }])
  })

  it('sem título não salva', async () => {
    abrir()
    await novaMeta(' ')
    await criar()
    expect(screen.getByText('Dê um título à meta.')).toBeInTheDocument()
    expect(saveGoal).not.toHaveBeenCalled()
  })

  it('"Somar da agenda" só aparece com Semana e Número; trocar para Mês tira a opção e as ligações', async () => {
    abrir()
    await novaMeta('Horas')
    expect(screen.queryByRole('switch')).toBeNull()
    await userEvent.click(opcao('Número'))
    await userEvent.click(screen.getByRole('switch', { name: 'Somar da agenda' }))
    await userEvent.click(botao('Estudo'))
    await userEvent.click(opcao('Horas'))
    await userEvent.click(opcao('Mês'))
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Estudo' })).toBeNull()
    await userEvent.type(campo('Unidade'), 'h')
    await criar()
    await fechou()
    expect(goalBank.goals[0]).toMatchObject({ layer: 'month', kind: 'number', unit: 'h', linkedTypeIds: [], autoMode: null })
  })

  it('com "Somar da agenda", exige ao menos um tipo e um modo, Horas ou Vezes', async () => {
    abrir()
    await novaMeta('Treinos')
    await userEvent.click(opcao('Número'))
    await userEvent.click(screen.getByRole('switch', { name: 'Somar da agenda' }))
    expect(screen.queryByRole('textbox', { name: 'Unidade' })).toBeNull()
    await criar()
    expect(screen.getByText('Escolha ao menos um tipo de bloco.')).toBeInTheDocument()
    expect(screen.getByText('Escolha Horas ou Vezes.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Tipos de bloco' })).toHaveAccessibleDescription('Escolha ao menos um tipo de bloco.')
    expect(screen.getByRole('radiogroup', { name: 'O que somar' })).toHaveAccessibleDescription('Escolha Horas ou Vezes.')
    await userEvent.click(botao('Estudo'))
    await criar()
    expect(screen.queryByText('Escolha ao menos um tipo de bloco.')).toBeNull()
    expect(saveGoal).not.toHaveBeenCalled()
    await userEvent.click(opcao('Vezes'))
    await userEvent.type(campo('Alvo'), '2')
    await criar()
    await fechou()
    expect(goalBank.goals[0]).toMatchObject({ target: 2, unit: null, autoMode: 'times', linkedTypeIds: ['est'] })
    expect(await screen.findByText('0 / 2 vezes')).toBeInTheDocument()
  })

  it('alvo "7,5" grava 7.5; alvo "abc" mostra "Use só números."; zero e vazio', async () => {
    abrir()
    await novaMeta('Correr')
    await userEvent.click(opcao('Número'))
    await userEvent.type(campo('Alvo (opcional)'), 'abc')
    await criar()
    expect(screen.getByText('Use só números.')).toBeInTheDocument()
    await trocarTexto('Alvo (opcional)', '0')
    await criar()
    expect(screen.getByText('O alvo precisa ser maior que zero.')).toBeInTheDocument()
    expect(saveGoal).not.toHaveBeenCalled()
    await trocarTexto('Alvo (opcional)', '7,5')
    await criar()
    await fechou()
    expect(goalBank.goals[0].target).toBe(7.5)
  })

  it('se o banco recusa, a folha fica aberta, e tentar de novo não duplica', async () => {
    abrir()
    await novaMeta('Correr')
    vi.mocked(saveGoal).mockRejectedValueOnce(new Error('sem rede'))
    await criar()
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(campo('Título')).toHaveValue('Correr')
    await criar()
    await fechou()
    const [primeira, segunda] = vi.mocked(saveGoal).mock.calls.map(([, goal]) => goal.id)
    expect(segunda).toBe(primeira)
    expect(goalBank.goals).toHaveLength(1)
  })
})

describe('progresso', () => {
  it('atualizar progresso: +5 e Salvar grava a soma; o valor nunca fica negativo', async () => {
    abrir([meta('t', 'Treinos', { target: 120, manualProgress: 1 })])
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar progresso de Treinos' }))
    expect(screen.getByRole('dialog', { name: 'Atualizar progresso' })).toHaveTextContent('de 120 vezes')
    await userEvent.click(botao('Menos 1'))
    expect(botao('Menos 1')).toBeDisabled()
    await userEvent.click(botao('Mais 1'))
    await userEvent.click(botao('+5'))
    await userEvent.click(botao('+5'))
    await salvarProgresso()
    await fechou()
    expect(patches()).toEqual([['t', { manualProgress: 11 }]])
    expect(await screen.findByText('11 / 120 vezes')).toBeInTheDocument()
  })

  it('meta sem alvo mostra o valor num botão que abre o ajuste', async () => {
    abrir([meta('p', 'Páginas lidas', { target: null, unit: 'páginas', manualProgress: 86 })])
    expect(await screen.findByRole('button', { name: 'Editar Páginas lidas' })).toHaveAccessibleDescription('Sem alvo')
    await userEvent.click(botao('Ajustar Páginas lidas: 86 páginas'))
    await trocarTexto('Progresso', '90')
    await salvarProgresso()
    expect(await screen.findByText('90 páginas')).toBeInTheDocument()
  })

  it.each(['Enter', 'botão'])('campo de progresso vazio não grava o algarismo que sobrou (%s)', async (jeito) => {
    abrir([meta('p', 'Páginas', { target: 100, unit: null, manualProgress: 86 })])
    await ajustar('Páginas')
    await userEvent.type(campo('Progresso'), '{Backspace}{Backspace}')
    if (jeito === 'Enter') await userEvent.keyboard('{Enter}')
    else await salvarProgresso()
    expect(await screen.findByText('Use só números.')).toBeInTheDocument()
    expect(campo('Progresso')).toHaveValue('')
    expect(campo('Progresso')).toBeInvalid()
    expect(updateGoal).not.toHaveBeenCalled()
    await userEvent.type(campo('Progresso'), '90')
    expect(screen.queryByText('Use só números.')).toBeNull()
    await salvarProgresso()
    await fechou()
    expect(patches()).toEqual([['p', { manualProgress: 90 }]])
  })

  it('meta automática não oferece ajuste manual', async () => {
    abrir([estudo(), estudo({ id: 's', title: 'Estudo livre', target: null })])
    expect(await screen.findByText('0 / 4 h')).toBeInTheDocument()
    expect(screen.getByText('0 h')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Atualizar progresso|^Ajustar/ })).toBeNull()
  })

  it('concluir custa um toque, e se o banco recusa a marca volta', async () => {
    abrir([meta('c', 'Entregar a lista', { kind: 'check', target: null, unit: null })])
    const marca = await screen.findByRole('checkbox', { name: /^Entregar a lista/ })
    await userEvent.click(marca)
    expect(marca).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(patches()).toEqual([['c', { done: true }]]))
    vi.mocked(updateGoal).mockRejectedValueOnce(new Error('sem rede'))
    await userEvent.click(marca)
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    await waitFor(() => expect(marca).toHaveAttribute('aria-checked', 'true'))
  })
})

describe('editar e apagar', () => {
  it('tocar no título abre a edição; Apagar meta pede confirmação', async () => {
    abrir([meta('t', 'Treinos')])
    await editar('Treinos')
    expect(screen.getByRole('dialog', { name: 'Editar meta' })).toBeInTheDocument()
    expect(campo('Título')).toHaveValue('Treinos')
    expect(campo('Alvo (opcional)')).toHaveValue('5')
    await userEvent.click(botao('Apagar meta'))
    expect(deleteGoal).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar meta' }))
    await fechou()
    expect(await screen.findByText(/^Nenhuma meta/)).toBeInTheDocument()
    expect(goalBank.goals).toEqual([])
  })

  it('grava só o que mudou, sem tocar nas ligações nem na meta-mãe', async () => {
    abrir([estudo({ parentId: 'mae' }), meta('mae', 'Estudar no mês', { layer: 'month', period: '2026-12' })])
    await editar('Horas de estudo')
    await trocarTexto('Alvo', '6')
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['h', { target: 6 }]])
    expect(goalBank.goals.find((g) => g.id === 'h')?.parentId).toBe('mae')
  })

  it('salvar sem mudar nada só fecha', async () => {
    abrir([estudo()])
    await editar('Horas de estudo')
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(updateGoal).not.toHaveBeenCalled()
  })

  it('trocar uma meta automática para Concluir limpa alvo, modo e ligações', async () => {
    abrir([estudo()])
    await editar('Horas de estudo')
    await userEvent.click(opcao('Concluir'))
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['h', { kind: 'check', target: null, autoMode: null, linkedTypeIds: [] }]])
  })

  it('trocar de número para Concluir limpa alvo e unidade', async () => {
    abrir([meta('t', 'Treinos')])
    await editar('Treinos')
    await userEvent.click(opcao('Concluir'))
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['t', { kind: 'check', target: null, unit: null }]])
  })

  it('meta concluída que vira Número não guarda o "concluída", mas o progresso fica', async () => {
    abrir([meta('c', 'Ler', { kind: 'check', target: null, unit: null, done: true, manualProgress: 3 })])
    await editar('Ler')
    await userEvent.click(opcao('Número'))
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['c', { kind: 'number', done: false }]])
    expect(goalBank.goals[0].manualProgress).toBe(3)
  })

  it('tipo apagado em outro aparelho: diz o motivo e relê os tipos', async () => {
    abrir([estudo()])
    await editar('Horas de estudo')
    bank.types = bank.types.filter((type) => type.id !== 'tre')
    await userEvent.click(botao('Treino'))
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText('Este tipo de bloco não existe mais.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Treino' })).toBeNull())
    expect(screen.getByRole('dialog', { name: 'Editar meta' })).toBeInTheDocument()
  })

  it('levar uma meta automática para o mês tira as ligações e a mostra no mês', async () => {
    abrir([estudo()])
    await editar('Horas de estudo')
    await userEvent.click(opcao('Mês'))
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['h', { layer: 'month', period: '2026-12', autoMode: null, linkedTypeIds: [] }]])
    expect(await screen.findByText('Horas de estudo')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Mês' })).toHaveAttribute('aria-checked', 'true')
  })

  it('com a folha aberta, o que não foi mexido acompanha outro aparelho, e só o alvo é gravado', async () => {
    const { queryClient } = abrir([meta('t', 'Treinos')])
    await editar('Treinos')
    await trocarTexto('Alvo (opcional)', '7')
    goalBank.goals = [meta('t', 'Treinos e corrida', { unit: 'treinos' })]
    await queryClient.invalidateQueries({ queryKey: ['goals'] })
    await waitFor(() => expect(campo('Título')).toHaveValue('Treinos e corrida'))
    expect(campo('Alvo (opcional)')).toHaveValue('7')
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(patches()).toEqual([['t', { target: 7 }]])
    expect(goalBank.goals).toEqual([meta('t', 'Treinos e corrida', { unit: 'treinos', target: 7 })])
  })

  it('meta apagada em outro aparelho: avisa em vez de fingir que salvou, e não a traz de volta', async () => {
    abrir([meta('t', 'Treinos'), meta('c', 'Lista', { kind: 'check', target: null, unit: null })])
    await editar('Treinos')
    goalBank.goals = goalBank.goals.filter((g) => g.id !== 't')
    await trocarTexto('Alvo (opcional)', '7')
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText('Esta meta foi apagada em outro aparelho.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Editar meta' })).toBeInTheDocument()
    await userEvent.click(botao('Cancelar'))
    await waitFor(() => expect(screen.queryByText('Treinos')).toBeNull())
    expect(goalBank.goals.map((g) => g.id)).toEqual(['c'])
  })

  it('edição que falhou no meio: desfazer um campo e tentar de novo termina certo', async () => {
    abrir([estudo()])
    await editar('Horas de estudo')
    // O título chegou ao banco, as ligações não, e a releitura ainda não voltou.
    vi.mocked(updateGoal).mockImplementationOnce(async (_db, id, patch) => {
      goalBank.goals = goalBank.goals.map((g) => (g.id === id ? { ...g, title: patch.title! } : g))
      vi.mocked(listGoals).mockReturnValueOnce(new Promise(() => {}))
      throw new BlockTypeGoneError()
    })
    await trocarTexto('Título', 'Outro')
    await userEvent.click(botao('Treino'))
    await userEvent.click(botao('Salvar'))
    expect(await screen.findByText('Este tipo de bloco não existe mais.')).toBeInTheDocument()
    await trocarTexto('Título', 'Horas de estudo')
    await userEvent.click(botao('Treino'))
    await userEvent.click(botao('Salvar'))
    await fechou()
    expect(goalBank.goals).toEqual([estudo()])
  })
})

describe('Hoje e Agenda', () => {
  it('Hoje: sem metas na semana, "Nenhuma meta. Defina uma em Metas."; "Metas do mês" abre /metas já em Mês', async () => {
    abrir([], { route: '/' })
    expect(await screen.findByText('Nenhuma meta. Defina uma em Metas.')).toBeInTheDocument()
    await userEvent.click(botao('Metas do mês'))
    expect(await screen.findByText(/^Nenhuma meta neste mês/)).toBeInTheDocument()
  })

  it('marcar um bloco de Estudo de 2 h em Hoje soma 2 h na meta na hora', async () => {
    abrir([estudo()], { route: '/' })
    expect(await screen.findByText('0 / 4 h')).toBeInTheDocument()
    vi.mocked(updateWeekBlock).mockReturnValue(new Promise(() => {})) // o banco nunca responde
    await userEvent.click(await screen.findByRole('checkbox', { name: /^Estudo/ }))
    expect(await screen.findByText('2 / 4 h')).toBeInTheDocument()
    expect(screen.getByText('1 meta')).toBeInTheDocument()
  })

  it('a Agenda mostra as metas da semana aberta, e sem nenhuma não abre a seção', async () => {
    abrir([meta('t', 'Treinos', { period: '2026-12-28' })], { route: '/agenda' })
    await screen.findByRole('heading', { name: 'Quarta, 23' })
    expect(screen.queryByRole('heading', { name: 'Metas desta semana' })).toBeNull()
    await userEvent.click(botao('Próxima semana'))
    expect(await screen.findByRole('heading', { name: 'Metas desta semana' })).toBeInTheDocument()
    expect(screen.getByText('0 / 5 vezes')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Metas do mês' })).toBeNull()
  })
})

it('metas sem internet explicam', async () => {
  abrir()
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar as metas, conecte-se à internet.')
})

// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listDone, setHabitDone } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import type { DoneIndex } from '../../domain/habits'
import type { Task } from '../../domain/tasks'
import { feitos, habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { TodayScreen } from './TodayScreen'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn(),
  setHabitDone: vi.fn(),
}))

const HOJE = '2026-12-18'
const ONTEM = '2026-12-17'
const INICIO = '2026-11-02' // 18 de dezembro é o dia 47
const TODOS = ['programar', 'treinar', 'ler', 'ingles', 'dormir']
const cinco = [
  habito('programar', 'Programar', INICIO, { targetText: '2 horas' }),
  habito('treinar', 'Treinar', INICIO),
  habito('ler', 'Ler', INICIO),
  habito('ingles', 'Inglês', INICIO),
  habito('dormir', 'Dormir até 23h', INICIO),
]

/** Banco de mentira: grava e relê as marcações. */
let banco: DoneIndex

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(listDone).mockReset().mockImplementation(async () => banco)
  vi.mocked(setHabitDone).mockReset().mockImplementation(async (_db, id, date, done) => {
    const ids = new Set(banco.get(date))
    if (done) ids.add(id)
    else ids.delete(id)
    banco = new Map(banco).set(date, ids)
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function abrir(habits: HabitRecord[], done: DoneIndex = new Map(), userId = 'u1', tasks: Task[] = []) {
  banco = done
  const seed = seedHabitos(habits, done, HOJE)
  seed[0] = [['profile'], { id: userId, name: null, theme: 'system' }]
  seed.push([['tasks'], tasks], [['blockTypes'], []], [['baseBlocks'], []], [['week', '2026-12-14'], null], [['goals', 'week', '2026-12-14'], []])
  return renderApp(
    <Routes>
      <Route index element={<TodayScreen />} />
      <Route path="habitos" element={<h1>Hábitos</h1>} />
      <Route path="ajustes" element={<h1>Ajustes</h1>} />
    </Routes>,
    { seed },
  )
}
const marca = (name: RegExp) => screen.getByRole('checkbox', { name })
const fogo = () => screen.getByRole('region', { name: 'Fogo de hoje' })

it('marcar o 4º de 5 hábitos acende o fogo na hora e a contagem vira 4 de 5', async () => {
  vi.mocked(setHabitDone).mockReturnValue(new Promise(() => {})) // o banco nunca responde
  abrir(cinco, feitos(INICIO, ONTEM, TODOS, { [HOJE]: ['programar', 'treinar', 'ler'] }))
  expect(screen.getByText('Sexta, 18 de dezembro')).toBeInTheDocument()
  expect(within(fogo()).getByText('Falta 1 para acender.')).toBeInTheDocument()
  expect(within(fogo()).getByText('46')).toBeInTheDocument()
  expect(screen.getByText('3 de 5')).toBeInTheDocument()

  await userEvent.click(marca(/^Inglês/))
  expect(await within(fogo()).findByText('Dia 47. Fogo aceso.')).toBeInTheDocument()
  expect(within(fogo()).getByRole('img', { name: 'Fogo aceso' })).toBeInTheDocument()
  expect(screen.getByText('4 de 5')).toBeInTheDocument()
  expect(marca(/^Inglês/)).toBeChecked()
  expect(setHabitDone).toHaveBeenCalledWith(expect.anything(), 'ingles', HOJE, true)
})

it('se o banco recusa, a marca volta e o aviso aparece', async () => {
  vi.mocked(setHabitDone).mockRejectedValue(new Error('sem rede'))
  abrir(cinco, feitos(INICIO, ONTEM, TODOS))
  await userEvent.click(marca(/^Ler/))
  expect(await screen.findByText('Não deu para salvar. Tente de novo.')).toBeInTheDocument()
  await waitFor(() => expect(marca(/^Ler/)).not.toBeChecked())
})

it('cada hábito mostra a meta e o total do mês', () => {
  abrir(cinco, feitos(INICIO, ONTEM, TODOS, { '2026-12-05': [], [HOJE]: ['programar'] }))
  expect(screen.getByText('2 horas')).toBeInTheDocument()
  expect(screen.getByText('17 de 18 dias no mês')).toBeInTheDocument()
  expect(screen.getAllByText('16 de 17 dias no mês')).toHaveLength(4)
})

it('mostra "Marcar ontem" com "3 hábitos ficaram sem marcar" e abre a folha de ontem; some quando não falta nada', async () => {
  abrir(cinco, feitos(INICIO, ONTEM, TODOS, { [ONTEM]: ['programar', 'treinar'] }))
  expect(within(fogo()).getByText('Brasa. Hoje você reacende.')).toBeInTheDocument()
  expect(within(fogo()).getByText('Congelamento usado')).toBeInTheDocument()
  expect(screen.getByText('3 hábitos ficaram sem marcar')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /Marcar ontem/ }))
  expect(screen.getByRole('dialog', { name: 'Ontem' })).toBeInTheDocument()
  for (const nome of [/^Ler/, /^Inglês/, /^Dormir/]) {
    await userEvent.click(marca(nome))
    await waitFor(() => expect(marca(nome)).toBeChecked())
  }
  await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(screen.queryByRole('button', { name: /Marcar ontem/ })).toBeNull()
  expect(within(fogo()).getByText('Congelamento disponível')).toBeInTheDocument()
})

it('com um só hábito sem marcar, "Marcar ontem" fala no singular', () => {
  abrir(cinco, feitos(INICIO, ONTEM, TODOS, { [ONTEM]: TODOS.slice(1) }))
  expect(screen.getByText('1 hábito ficou sem marcar')).toBeInTheDocument()
})

// Sete dias de fogo: seis até ontem, mais hoje.
const semana = [habito('ler', 'Ler', '2026-12-12')]
const seisDias = feitos('2026-12-12', ONTEM, ['ler'])

it('o marco aparece uma vez: desmarcar e marcar de novo no mesmo dia não repete', async () => {
  abrir(semana, seisDias, 'marco-1')
  await userEvent.click(marca(/^Ler/))
  const marco = await screen.findByRole('dialog', { name: 'Marco de 7 dias' })
  expect(marco).toHaveTextContent('Uma semana inteira de fogo.')
  await userEvent.click(marco)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(localStorage.getItem(`marco:marco-1:7:${HOJE}`)).toBe('1')
  expect(within(fogo()).getByText('7 dias. Marco alcançado.')).toBeInTheDocument()

  await userEvent.click(marca(/^Ler/))
  await waitFor(() => expect(marca(/^Ler/)).not.toBeChecked())
  await userEvent.click(marca(/^Ler/))
  await waitFor(() => expect(marca(/^Ler/)).toBeChecked())
  expect(within(fogo()).getByText('7 dias. Marco alcançado.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('o marco já visto continua visto ao abrir o app de novo', () => {
  localStorage.setItem(`marco:marco-2:7:${HOJE}`, '1')
  abrir(semana, feitos('2026-12-12', HOJE, ['ler']), 'marco-2')
  expect(within(fogo()).getByText('7 dias. Marco alcançado.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('sem armazenamento, o marco fecha e não volta ao sair e voltar para Hoje', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  const done = feitos('2026-12-12', HOJE, ['ler'])
  const { unmount } = abrir(semana, done, 'marco-3')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  unmount()
  abrir(semana, done, 'marco-3')
  expect(within(fogo()).getByText('7 dias. Marco alcançado.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('marco alcançado ao corrigir ontem espera a folha fechar', async () => {
  // Ontem congelou: sem ele são 6 dias de fogo; com ele, 7.
  abrir(semana, feitos('2026-12-12', HOJE, ['ler'], { [ONTEM]: [] }), 'marco-4')
  await userEvent.click(screen.getByRole('button', { name: /Marcar ontem/ }))
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Ontem' })).getByRole('checkbox', { name: /^Ler/ }))
  await screen.findByText('Dia aceso')
  expect(screen.queryByRole('dialog', { name: 'Marco de 7 dias' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(await screen.findByRole('dialog', { name: 'Marco de 7 dias' })).toBeInTheDocument()
})

it('sem hábitos ativos, mostra um convite para criar o primeiro, sem o cabeçalho do fogo', async () => {
  abrir([])
  expect(screen.queryByRole('region', { name: 'Fogo de hoje' })).toBeNull()
  expect(listDone).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Criar hábito' }))
  expect(screen.getByRole('heading', { name: 'Hábitos' })).toBeInTheDocument()
})

it('hábito arquivado não aparece em Hoje; só com arquivados, vale o convite', () => {
  abrir([habito('ler', 'Ler', '', { periods: [{ start: INICIO, end: HOJE }] })])
  expect(screen.queryByText('Ler')).toBeNull()
  expect(screen.getByRole('button', { name: 'Criar hábito' })).toBeInTheDocument()
})

it('hábito criado hoje: o dia ainda não conta, sem contagem de 0 de 0', () => {
  abrir([habito('ler', 'Ler', HOJE)])
  expect(within(fogo()).getByText('Hoje não conta para o fogo.')).toBeInTheDocument()
  expect(screen.queryByText('0 de 0')).toBeNull()
  expect(marca(/^Ler/)).not.toBeChecked()
})

it('na virada do dia a tela continua no lugar enquanto as marcações são relidas', async () => {
  abrir(cinco, feitos(INICIO, HOJE, TODOS))
  vi.mocked(listDone).mockReturnValue(new Promise(() => {}))
  vi.setSystemTime(new Date(2026, 11, 19, 0, 1))
  fireEvent(document, new Event('visibilitychange'))
  expect(await screen.findByText('Sábado, 19 de dezembro')).toBeInTheDocument()
  expect(within(fogo()).getByText('Faltam 4 para acender.')).toBeInTheDocument()
  expect(screen.getByText('0 de 5')).toBeInTheDocument()
})

it('as seções seguem a ordem: hábitos, rotina, tarefas, metas; sem blocos, a rotina diz onde montá-la', () => {
  const lista: Task = { id: 't', title: 'Lista 4', due: HOJE, createdAt: '2026-12-01T10:00:00.000Z', completedOn: null }
  abrir(cinco, feitos(INICIO, ONTEM, TODOS), 'u1', [lista])
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Hábitos', 'Rotina', 'Tarefas', 'Metas da semana'])
  expect(screen.getByText('Sem blocos hoje. Monte sua rotina na Agenda.')).toBeInTheDocument()
})

/** jsdom não tem matchMedia; sem ele a tela é a de celular. */
function telaLarga(largura: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity) <= largura,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}
const colunaDe = (el: HTMLElement) => el.closest('.today-col')

it('no computador, Hoje fica em duas colunas: fogo e metas de um lado; hábitos, rotina e tarefas do outro', () => {
  telaLarga(1280)
  const lista: Task = { id: 't', title: 'Lista 4', due: HOJE, createdAt: '2026-12-01T10:00:00.000Z', completedOn: null }
  abrir(cinco, feitos(INICIO, ONTEM, TODOS), 'u1', [lista])
  const titulo = (name: string) => screen.getByRole('heading', { name })
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Metas da semana', 'Hábitos', 'Rotina', 'Tarefas'])

  const esquerda = colunaDe(fogo())
  expect(esquerda).not.toBeNull()
  expect(colunaDe(screen.getByRole('heading', { level: 1, name: 'Hoje' }))).toBe(esquerda)
  expect(colunaDe(titulo('Metas da semana'))).toBe(esquerda)
  const direita = colunaDe(titulo('Hábitos'))
  expect(direita).not.toBeNull()
  expect(direita).not.toBe(esquerda)
  expect(colunaDe(titulo('Rotina'))).toBe(direita)
  expect(colunaDe(titulo('Tarefas'))).toBe(direita)
  // Ajustes fica no menu lateral, como na tela aprovada.
  expect(screen.queryByRole('button', { name: 'Ajustes' })).toBeNull()
})

it('na tela bem larga, como a aprovada, são três colunas: hábitos ficam sozinhos no meio', () => {
  telaLarga(1440)
  const lista: Task = { id: 't', title: 'Lista 4', due: HOJE, createdAt: '2026-12-01T10:00:00.000Z', completedOn: null }
  abrir(cinco, feitos(INICIO, ONTEM, TODOS), 'u1', [lista])
  const titulo = (name: string) => screen.getByRole('heading', { name })
  const colunas = new Set([fogo(), titulo('Hábitos'), titulo('Rotina')].map(colunaDe))
  expect(colunas.size).toBe(3)
  expect(colunaDe(titulo('Metas da semana'))).toBe(colunaDe(fogo()))
  expect(colunaDe(titulo('Tarefas'))).toBe(colunaDe(titulo('Rotina')))
})

it('no computador, enquanto carrega, o título de Hoje já aparece', async () => {
  telaLarga(1280)
  vi.mocked(listDone).mockReturnValue(new Promise(() => {}))
  const seed = seedHabitos(cinco, new Map(), HOJE).filter(([key]) => key[0] !== 'done')
  seed[0] = [['profile'], { id: 'u1', name: null, theme: 'system' }]
  renderApp(<TodayScreen />, { seed })
  expect(screen.getByRole('heading', { level: 1, name: 'Hoje' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Hábitos' })).toBeNull()
})

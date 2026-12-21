// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listDone, setHabitDone } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import type { DoneIndex } from '../../domain/habits'
import { feitos, habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { HabitsScreen } from './HabitsScreen'
import { MonthView } from './MonthView'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn(),
  setHabitDone: vi.fn(),
}))

const HOJE = '2026-12-18'
const nomes = ['Ler', 'Treinar', 'Inglês', 'Programar', 'Dormir']
const cinco = nomes.map((nome) => habito(nome, nome, '2026-11-01'))
// Dia 17: 4 dos 5 feitos, então o fogo acende. Os outros dias, todos feitos.
const marcas = feitos('2026-11-01', '2026-12-18', nomes, { '2026-12-17': nomes.slice(0, 4) })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(setHabitDone).mockReset().mockReturnValue(new Promise(() => {}))
  vi.mocked(listDone).mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(habits: HabitRecord[] = cinco, done: DoneIndex = marcas) {
  return renderApp(<MonthView />, { seed: seedHabitos(habits, done, HOJE) })
}
const dias = () => screen.getAllByRole('button', { name: /de (novembro|dezembro),/ })

it('cada dia tem nome acessível, como "Quinta, 17 de dezembro, 4 de 5 feitos, fogo aceso"', () => {
  abrir()
  expect(screen.getByRole('button', { name: 'Quinta, 17 de dezembro, 4 de 5 feitos, fogo aceso' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Quarta, 16 de dezembro, 5 de 5 feitos, fogo aceso' })).toBeEnabled()
  expect(screen.getByRole('heading', { name: 'Dezembro' })).toBeInTheDocument()
  expect(screen.getByText('18 dias acesos')).toBeInTheDocument()
  expect(dias()).toHaveLength(31)
})

it('tocar no dia 17 abre a folha do dia 17', async () => {
  abrir()
  await userEvent.click(screen.getByRole('button', { name: /^Quinta, 17 de dezembro/ }))
  const folha = screen.getByRole('dialog', { name: 'Ontem' })
  expect(folha).toHaveAccessibleDescription('Quinta, 17 de dezembro')
  expect(within(folha).getByText('4 de 5 hábitos')).toBeInTheDocument()
})

it('dias futuros não abrem a folha', async () => {
  abrir()
  const futuro = screen.getByRole('button', { name: /^Sábado, 19 de dezembro/ })
  expect(futuro).toBeDisabled()
  await userEvent.click(futuro)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('volta para novembro, que tem 30 colunas, e não passa do mês atual', async () => {
  abrir()
  expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
  expect(screen.getByRole('heading', { name: 'Novembro' })).toBeInTheDocument()
  expect(dias()).toHaveLength(30)
  expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
  expect(screen.getByRole('heading', { name: 'Dezembro' })).toBeInTheDocument()
})

it('não volta antes do mês do primeiro hábito', async () => {
  abrir()
  await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
  expect(screen.getByRole('heading', { name: 'Novembro' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled()
})

it('marcar ontem na folha atualiza a grade e o fogo', async () => {
  abrir(cinco, feitos('2026-11-01', '2026-12-18', nomes, { '2026-12-17': nomes.slice(0, 2) }))
  expect(screen.getByRole('button', { name: 'Quinta, 17 de dezembro, 2 de 5 feitos, fogo em brasa' })).toBeInTheDocument()
  expect(screen.getByText('17 dias acesos')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^Quinta, 17 de dezembro/ }))
  const folha = screen.getByRole('dialog', { name: 'Ontem' })
  await userEvent.click(within(folha).getByRole('checkbox', { name: /Inglês/ }))
  await userEvent.click(within(folha).getByRole('checkbox', { name: /Programar/ }))
  await userEvent.click(within(folha).getByRole('button', { name: 'Fechar' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Quinta, 17 de dezembro, 4 de 5 feitos, fogo aceso' })).toBeInTheDocument())
  expect(screen.getByText('18 dias acesos')).toBeInTheDocument()
})

it('sem nenhum hábito no mês, mostra "Nenhum hábito neste mês."', () => {
  abrir([habito('ler', 'Ler', '2026-12-30')], new Map())
  expect(screen.getByText('Nenhum hábito neste mês.')).toBeInTheDocument()
})

it('na aba Hábitos, o seletor troca entre a lista e a grade do mês', async () => {
  renderApp(<HabitsScreen />, { seed: seedHabitos(cinco, marcas, HOJE) })
  expect(screen.getByRole('radio', { name: 'Lista' })).toBeChecked()
  expect(screen.queryByRole('heading', { name: 'Dezembro' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Mês' }))
  expect(screen.getByRole('heading', { name: 'Dezembro' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Lista' }))
  expect(screen.getByText('5 ativos')).toBeInTheDocument()
})

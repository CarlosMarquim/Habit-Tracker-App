// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listDone, setHabitDone } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import type { DoneIndex } from '../../domain/habits'
import { feitos, habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { DaySheet } from './DaySheet'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn(),
  setHabitDone: vi.fn(),
}))

const HOJE = '2026-12-18'
const ler = habito('ler', 'Ler', '2026-12-10', { targetText: '15 minutos' })
const treinar = habito('treinar', 'Treinar', '2026-12-10')
const ingles = habito('ingles', 'Inglês', '2026-12-17')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(setHabitDone).mockReset().mockReturnValue(new Promise(() => {}))
  vi.mocked(listDone).mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(date: string, habits: HabitRecord[] = [ler, treinar, ingles], done: DoneIndex = feitos('2026-12-10', '2026-12-17', ['ler'])) {
  const onClose = vi.fn()
  function Tela() {
    const [dia, setDia] = useState<string | null>(date)
    return <DaySheet date={dia} onDateChange={setDia} onClose={() => { onClose(); setDia(null) }} />
  }
  renderApp(<Tela />, { seed: seedHabitos(habits, done, HOJE) })
  return { onClose }
}
const marca = (name: RegExp) => screen.getByRole('checkbox', { name })

it('ontem é editável; anteontem aparece travado; hábito inexistente no dia fica neutro', async () => {
  abrir('2026-12-17')
  expect(screen.getByRole('dialog', { name: 'Ontem' })).toHaveAccessibleDescription('Quinta, 17 de dezembro')
  expect(screen.getByText('Falta 1 para acender')).toBeInTheDocument()
  expect(screen.getByText('1 de 2 hábitos')).toBeInTheDocument()

  await userEvent.click(marca(/^Treinar/))
  expect(setHabitDone).toHaveBeenCalledWith(expect.anything(), 'treinar', '2026-12-17', true)
  await waitFor(() => expect(marca(/^Treinar/)).toBeChecked())
  expect(screen.getByText('Dia aceso')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
  expect(screen.getByRole('dialog', { name: '16 de dezembro' })).toHaveAccessibleDescription('Quarta-feira')
  expect(screen.getByText('Dias anteriores a ontem ficam só para ver.')).toBeInTheDocument()
  expect(screen.getByText('Dia não acendeu')).toBeInTheDocument()
  expect(marca(/^Treinar/)).toHaveAttribute('aria-disabled', 'true')
  await userEvent.click(marca(/^Treinar/))
  expect(setHabitDone).toHaveBeenCalledTimes(1)
  expect(marca(/^Treinar/)).not.toBeChecked()

  expect(screen.getByText('Ainda não existia')).toBeInTheDocument()
  expect(marca(/^Inglês/)).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByText('1 de 2 hábitos')).toBeInTheDocument()
})

it('as setas passam de dia e a da direita para em hoje', async () => {
  abrir('2026-12-16')
  const proximo = screen.getByRole('button', { name: 'Próximo dia' })
  await userEvent.click(proximo)
  expect(screen.getByRole('dialog', { name: 'Ontem' })).toBeInTheDocument()
  expect(proximo).toBeEnabled()
  await userEvent.click(proximo)
  expect(screen.getByRole('dialog', { name: 'Hoje' })).toBeInTheDocument()
  expect(proximo).toBeDisabled()
})

it('a seta da esquerda para no primeiro dia com hábito', () => {
  abrir('2026-12-10')
  expect(screen.getByRole('button', { name: 'Dia anterior' })).toBeDisabled()
})

it('hábito arquivado aparece só nos dias em que estava ativo', async () => {
  const rezar = habito('rezar', 'Rezar', '', { periods: [{ start: '2026-12-10', end: '2026-12-17' }] })
  abrir('2026-12-17', [ler, rezar])
  const lista = within(screen.getByRole('dialog'))
  expect(lista.queryByText('Rezar')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
  expect(lista.getByText('Rezar')).toBeInTheDocument()
})

it('num dia dentro do período arquivado, o hábito que voltou fica neutro sem dizer que não existia', () => {
  const voltou = habito('v', 'Correr', '', { periods: [{ start: '2026-12-10', end: '2026-12-14' }, { start: '2026-12-18', end: null }] })
  abrir('2026-12-17', [ler, voltou])
  expect(screen.getByText('Arquivado neste dia')).toBeInTheDocument()
  expect(marca(/^Correr/)).toHaveAttribute('aria-disabled', 'true')
})

it('dia sem nenhum hábito na conta não fala em acender', () => {
  abrir(HOJE, [habito('novo', 'Novo', HOJE)], new Map())
  expect(screen.getByText('Este dia não conta para o fogo')).toBeInTheDocument()
  expect(marca(/^Novo/)).toBeEnabled()
})

it('fechar avisa quem abriu, e sem data a folha não aparece', async () => {
  const { onClose } = abrir('2026-12-17')
  await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('dialog')).toBeNull()
})

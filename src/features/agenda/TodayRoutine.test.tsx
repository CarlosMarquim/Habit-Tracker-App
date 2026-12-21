// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bank, bloco, guardada, mockWeeks, resetBank, tipo } from '../../test/agendaBank'
import { renderApp } from '../../test/render'
import { TodayRoutine } from './TodayRoutine'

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
  getStoredWeek: vi.fn(),
  ensureWeekCopy: vi.fn(),
  refillEmptyWeek: vi.fn(),
  replaceWeek: vi.fn(),
  saveWeekBlock: vi.fn(),
  updateWeekBlock: vi.fn(),
  deleteWeekBlock: vi.fn(),
}))

const ATUAL = '2026-12-21'
/** O relógio passou enquanto o app estava em segundo plano. */
function relogio(dia: number, hora: number, min = 0) {
  vi.setSystemTime(new Date(2026, 11, dia, hora, min))
  fireEvent(document, new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 9) })
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(start: Partial<typeof bank> = {}) {
  resetBank({
    types: [tipo('fac', 'Faculdade'), tipo('tre', 'Treino', 'musgo')],
    base: [
      bloco('a', 'fac', { weekday: 3 }),
      bloco('b', 'tre', { weekday: 3, start: '12:00', end: '13:00' }),
      bloco('c', 'tre', { weekday: 4, detail: 'Natação' }),
    ],
    ...start,
  })
  mockWeeks()
  return renderApp(<TodayRoutine />, { seed: [[['profile'], { id: 'u1', name: 'Ana', theme: 'system' }]] })
}
const agora = () => document.querySelector('[aria-current="time"]')

it('Hoje destaca o bloco de agora e muda o destaque quando o relógio passa do fim', async () => {
  abrir()
  expect(await screen.findByText('Agora')).toBeInTheDocument()
  expect(agora()).toHaveTextContent('Faculdade')
  relogio(23, 12)
  await waitFor(() => expect(agora()).toHaveTextContent('Treino'))
  relogio(23, 13)
  await waitFor(() => expect(agora()).toBeNull())
})

it('mostra só os blocos do dia, marca com um toque e conta os feitos', async () => {
  abrir()
  expect(await screen.findByText('0 de 2')).toBeInTheDocument()
  expect(screen.queryByText(/Natação/)).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: /^Faculdade/ }))
  expect(await screen.findByText('1 de 2')).toBeInTheDocument()
  await waitFor(() => expect(guardada(ATUAL)?.blocks[0]).toMatchObject({ id: 'a@2026-12-23', done: true, actualMinutes: 240 }))
  expect(guardada(ATUAL)?.blocks).toHaveLength(3)

  await userEvent.click(screen.getByRole('checkbox', { name: /^Faculdade/ }))
  const folha = screen.getByRole('dialog', { name: 'Duração realizada' })
  await userEvent.click(within(folha).getByRole('button', { name: 'Desmarcar bloco' }))
  expect(await screen.findByText('0 de 2')).toBeInTheDocument()
})

it('abrir Hoje já cria a cópia da semana que começou', async () => {
  abrir()
  await waitFor(() => expect(guardada(ATUAL)?.blocks).toHaveLength(3))
})

it('na virada do dia mostra os blocos do novo dia e fecha o ajuste do anterior', async () => {
  abrir()
  await userEvent.click(await screen.findByRole('checkbox', { name: /^Faculdade/ }))
  await screen.findByText('1 de 2')
  await userEvent.click(screen.getByRole('checkbox', { name: /^Faculdade/ }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  relogio(24, 0, 1)
  expect(await screen.findByText(/Natação/)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('sem rotina base, mostra "Sem blocos hoje. Monte sua rotina na Agenda."; num dia livre, só "Sem blocos hoje."', async () => {
  const { unmount } = abrir({ base: [] })
  expect(await screen.findByText('Sem blocos hoje. Monte sua rotina na Agenda.')).toBeInTheDocument()
  expect(screen.queryByText('0 de 0')).toBeNull()
  unmount()
  vi.setSystemTime(new Date(2026, 11, 26, 9))
  abrir()
  expect(await screen.findByText('Sem blocos hoje.')).toBeInTheDocument()
})

it('cópia que ficou sem blocos avisa também em Hoje, sem botão: resolver é na Agenda', async () => {
  abrir({ weeks: [{ weekStart: ATUAL, blocks: [] }] })
  expect(await screen.findByText('Esta semana está sem nenhum bloco. Veja na Agenda.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})

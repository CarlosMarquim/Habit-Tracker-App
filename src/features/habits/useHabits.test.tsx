// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listDone, setHabitDone } from '../../data/habits'
import { feitos, habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { useHabits, useToggleHabit } from './useHabits'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn(),
  setHabitDone: vi.fn(),
}))

const HOJE = '2026-12-18'
const ler = habito('ler', 'Ler', '2026-12-10')
const rezar = habito('rezar', 'Rezar', '', { periods: [{ start: '2026-12-10', end: '2026-12-16' }] })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(setHabitDone).mockReset().mockReturnValue(new Promise(() => {}))
  vi.mocked(listDone).mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  vi.useRealTimers()
})

function Tela() {
  const { active, archived, done } = useHabits()
  const toggle = useToggleHabit()
  return (
    <>
      <p>Ativos: {active.map((x) => x.name).join()}</p>
      <p>Arquivados: {archived.map((x) => x.name).join()}</p>
      <p>Feitos ontem: {[...(done.get('2026-12-17') ?? [])].join()}</p>
      <button onClick={() => toggle(ler, '2026-12-16', true)}>Anteontem</button>
      <button onClick={() => toggle(ler, '2026-12-19', true)}>Amanhã</button>
      <button onClick={() => toggle(rezar, '2026-12-17', true)}>Arquivado</button>
      <button onClick={() => toggle(ler, '2026-12-17', true)}>Ontem</button>
    </>
  )
}
const tocar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('separa ativos de arquivados', () => {
  renderApp(<Tela />, { seed: seedHabitos([ler, rezar], new Map(), HOJE) })
  expect(screen.getByText('Ativos: Ler')).toBeInTheDocument()
  expect(screen.getByText('Arquivados: Rezar')).toBeInTheDocument()
})

it('só marca hoje ou ontem, e só hábito ativo no dia; não muta o cache', async () => {
  const original = feitos('2026-12-10', '2026-12-17', [])
  renderApp(<Tela />, { seed: seedHabitos([ler, rezar], original, HOJE) })
  tocar('Anteontem')
  tocar('Amanhã')
  tocar('Arquivado')
  tocar('Ontem')
  await waitFor(() => expect(screen.getByText('Feitos ontem: ler')).toBeInTheDocument())
  expect(vi.mocked(setHabitDone).mock.calls.map((c) => c.slice(1))).toEqual([['ler', '2026-12-17', true]])
  expect(original.get('2026-12-17')).toEqual(new Set())
})

it('se o primeiro dia muda, as marcações anteriores seguem na tela enquanto relê', async () => {
  const antigo = habito('antigo', 'Antigo', '2026-12-01')
  const { queryClient } = renderApp(<Tela />, { seed: seedHabitos([ler], feitos('2026-12-10', '2026-12-17', ['ler']), HOJE) })
  expect(screen.getByText('Feitos ontem: ler')).toBeInTheDocument()
  await act(async () => {
    queryClient.setQueryData(['habits'], [ler, antigo])
  })
  await waitFor(() => expect(screen.getByText('Ativos: Ler,Antigo')).toBeInTheDocument())
  expect(queryClient.getQueryCache().find({ queryKey: ['done', '2026-12-01'] })).toBeDefined()
  expect(screen.getByText('Feitos ontem: ler')).toBeInTheDocument()
})

// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi, onTestFinished } from 'vitest'
import { reorderHabits } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import { habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { HabitOrder } from './HabitOrder'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn().mockResolvedValue(new Map()),
  reorderHabits: vi.fn(),
}))

const programar: HabitRecord = { ...habito('programar', 'Programar', '2026-11-02', { targetText: '2 horas' }), position: 1 }
const ler: HabitRecord = { ...habito('ler', 'Ler', '2026-11-02'), position: 2 }
const treinar: HabitRecord = { ...habito('treinar', 'Treinar', '2026-11-02'), position: 3 }
const pausado: HabitRecord = { ...habito('rezar', 'Rezar', '', { periods: [{ start: '2026-11-02', end: '2026-12-01' }] }), position: 4 }

beforeEach(() => {
  vi.mocked(reorderHabits).mockReset().mockResolvedValue()
})

function abrir(onDone = vi.fn()) {
  const habits = [programar, ler, treinar, pausado]
  renderApp(<HabitOrder habits={[programar, ler, treinar]} onDone={onDone} />, { seed: seedHabitos(habits, new Map(), '2026-12-18') })
  return onDone
}
const ordem = () => screen.getAllByRole('listitem').map((li) => li.querySelector('.lm-item__title')?.textContent)

it('Descer em "Ler" troca com o seguinte; Subir no primeiro fica desativado', async () => {
  abrir()
  const user = userEvent.setup()
  expect(ordem()).toEqual(['Programar', 'Ler', 'Treinar'])
  expect(screen.getByRole('button', { name: 'Subir Programar' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Descer Treinar' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Descer Ler' }))
  expect(ordem()).toEqual(['Programar', 'Treinar', 'Ler'])
  expect(screen.getByRole('button', { name: 'Descer Ler' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Subir Treinar' })).toBeEnabled()

  await user.click(screen.getByRole('button', { name: 'Subir Ler' }))
  expect(ordem()).toEqual(['Programar', 'Ler', 'Treinar'])
})

it('Concluir grava a ordem nova numa chamada só, só com os ids', async () => {
  const onDone = abrir()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Descer Programar' }))
  await user.click(screen.getByRole('button', { name: 'Descer Programar' }))
  await user.click(screen.getByRole('button', { name: 'Concluir' }))

  await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  expect(reorderHabits).toHaveBeenCalledTimes(1)
  expect(reorderHabits).toHaveBeenCalledWith(expect.anything(), ['ler', 'treinar', 'programar'])
})

it('Concluir sem mudar a ordem não grava nada', async () => {
  const onDone = abrir()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Concluir' }))
  expect(onDone).toHaveBeenCalledTimes(1)
  expect(reorderHabits).not.toHaveBeenCalled()
})

it('depois de mover, o foco fica no mesmo botão do hábito e a nova posição é anunciada', async () => {
  abrir()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Subir Treinar' }))
  expect(screen.getByRole('button', { name: 'Subir Treinar' })).toHaveFocus()
  expect(screen.getByText('Treinar: posição 2 de 3')).toHaveAttribute('aria-live', 'polite')
  await user.click(screen.getByRole('button', { name: 'Subir Treinar' }))
  expect(screen.getByText('Treinar: posição 1 de 3')).toHaveAttribute('aria-live', 'polite')
  // chegou ao topo: Subir ficou desativado, o foco vai para Descer
  expect(screen.getByRole('button', { name: 'Descer Treinar' })).toHaveFocus()
  expect(ordem()).toEqual(['Treinar', 'Programar', 'Ler'])
})

it('cada linha tem a alça de arrastar com o nome do hábito', () => {
  abrir()
  expect(screen.getByRole('button', { name: 'Arrastar Ler' })).toBeInTheDocument()
  expect(screen.getByText('Arraste pela alça. A mesma ordem vale na Hoje e na grade do mês.')).toBeInTheDocument()
})

it('sem internet, a ordem explica que editar exige conexão', async () => {
  abrir()
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar os hábitos, conecte-se à internet.')
})

// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { saveHabits } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import { habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { HabitOrder } from './HabitOrder'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn().mockResolvedValue(new Map()),
  saveHabits: vi.fn(),
}))

const programar: HabitRecord = { ...habito('programar', 'Programar', '2026-11-02', { targetText: '2 horas' }), position: 1 }
const ler: HabitRecord = { ...habito('ler', 'Ler', '2026-11-02'), position: 2 }
const treinar: HabitRecord = { ...habito('treinar', 'Treinar', '2026-11-02'), position: 3 }
const pausado: HabitRecord = { ...habito('rezar', 'Rezar', '', { periods: [{ start: '2026-11-02', end: '2026-12-01' }] }), position: 4 }

beforeEach(() => {
  vi.mocked(saveHabits).mockReset().mockResolvedValue()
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

it('Concluir grava todas as posições numa chamada só', async () => {
  const onDone = abrir()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Descer Programar' }))
  await user.click(screen.getByRole('button', { name: 'Descer Programar' }))
  await user.click(screen.getByRole('button', { name: 'Concluir' }))

  await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  expect(saveHabits).toHaveBeenCalledTimes(1)
  const [, gravados] = vi.mocked(saveHabits).mock.calls[0]
  // os ativos na ordem nova, depois os arquivados: posições 1, 2, 3, 4 sem repetir
  expect(gravados.map((h) => [h.id, h.position])).toEqual([['ler', 1], ['treinar', 2], ['programar', 3], ['rezar', 4]])
})

it('Concluir sem mudar a ordem não grava nada', async () => {
  const onDone = abrir()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Concluir' }))
  expect(onDone).toHaveBeenCalledTimes(1)
  expect(saveHabits).not.toHaveBeenCalled()
})

it('cada linha tem a alça de arrastar com o nome do hábito', () => {
  abrir()
  expect(screen.getByRole('button', { name: 'Arrastar Ler' })).toBeInTheDocument()
  expect(screen.getByText('Arraste pela alça. A mesma ordem vale na Hoje e na grade do mês.')).toBeInTheDocument()
})

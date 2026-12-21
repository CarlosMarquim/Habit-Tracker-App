import { vi } from 'vitest'
import { BlockTypeGoneError } from '../data/agenda'
import * as goals from '../data/goals'
import type { Goal } from '../domain/goals'
import { bank } from './agendaBank'

/**
 * Banco de mentira das metas: ligar a um tipo exige que ele exista, e atualizar uma meta apagada falha
 * sem trazê-la de volta. O arquivo de teste precisa trocar as funções de `src/data/goals` por `vi.fn()`.
 */
export const goalBank: { goals: Goal[] } = { goals: [] }

export function mockGoals(start: Goal[] = []) {
  goalBank.goals = start
  const needTypes = (ids: string[] = []) => {
    if (ids.some((id) => !bank.types.some((type) => type.id === id))) throw new BlockTypeGoneError()
  }
  vi.mocked(goals.listGoals).mockReset().mockImplementation(async (_db, layer, period) =>
    goalBank.goals.filter((g) => g.layer === layer && g.period === period),
  )
  vi.mocked(goals.saveGoal).mockReset().mockImplementation(async (_db, goal) => {
    needTypes(goal.linkedTypeIds)
    goalBank.goals = [...goalBank.goals.filter((g) => g.id !== goal.id), goal]
  })
  vi.mocked(goals.updateGoal).mockReset().mockImplementation(async (_db, id, patch) => {
    if (!goalBank.goals.some((g) => g.id === id)) throw new goals.GoalGoneError()
    needTypes(patch.linkedTypeIds)
    goalBank.goals = goalBank.goals.map((g) => (g.id === id ? { ...g, ...patch } : g))
  })
  vi.mocked(goals.deleteGoal).mockReset().mockImplementation(async (_db, id) => {
    goalBank.goals = goalBank.goals.filter((g) => g.id !== id)
  })
}

/** Uma meta de número da semana de 21 de dezembro, com progresso à mão. */
export const meta = (id: string, title: string, extra: Partial<Goal> = {}): Goal => ({
  id, title, layer: 'week', period: '2026-12-21', kind: 'number', target: 5, unit: 'vezes',
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: [], autoMode: null, ...extra,
})

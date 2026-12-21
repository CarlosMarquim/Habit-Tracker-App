import { vi } from 'vitest'
import { BlockTypeGoneError } from '../data/agenda'
import * as goals from '../data/goals'
import { canBeChildOf, type Goal } from '../domain/goals'
import { markStarted } from '../features/onboarding/started'
import { bank } from './agendaBank'

/**
 * Banco de mentira das metas: ligar a um tipo ou a uma meta-mãe exige que existam, apagar a mãe solta as
 * ligadas, mudar a mãe de camada solta as que não cabem mais, e atualizar uma meta apagada falha sem trazê-la
 * de volta. O arquivo de teste precisa trocar as funções de `src/data/goals` por `vi.fn()`.
 */
export const goalBank: { goals: Goal[] } = { goals: [] }

export function mockGoals(start: Goal[] = []) {
  goalBank.goals = start
  // As contas dos testes já passaram pelo primeiro uso: sem hábitos e sem a marca, as abas levariam a ele.
  markStarted('u1')
  markStarted('u2')
  const needTypes = (ids: string[] = []) => {
    if (ids.some((id) => !bank.types.some((type) => type.id === id))) throw new BlockTypeGoneError()
  }
  const needParent = (id: string | null = null) => {
    if (id !== null && !goalBank.goals.some((g) => g.id === id)) throw new goals.ParentGoalGoneError()
  }
  vi.mocked(goals.listChildGoals).mockReset().mockImplementation(async (_db, parentId) =>
    goalBank.goals.filter((g) => g.parentId === parentId),
  )
  vi.mocked(goals.listGoals).mockReset().mockImplementation(async (_db, layer, period) =>
    goalBank.goals.filter((g) => g.layer === layer && g.period === period),
  )
  vi.mocked(goals.saveGoal).mockReset().mockImplementation(async (_db, goal) => {
    needParent(goal.parentId)
    needTypes(goal.linkedTypeIds)
    goalBank.goals = [...goalBank.goals.filter((g) => g.id !== goal.id), goal]
  })
  vi.mocked(goals.updateGoal).mockReset().mockImplementation(async (_db, id, patch) => {
    const stored = goalBank.goals.find((g) => g.id === id)
    if (!stored) throw new goals.GoalGoneError()
    const moved = { ...stored, ...patch }
    if (patch.layer !== undefined || patch.period !== undefined) {
      goalBank.goals = goalBank.goals.map((g) => (g.parentId === id && !canBeChildOf(g, moved) ? { ...g, parentId: null } : g))
    }
    needParent(patch.parentId)
    needTypes(patch.linkedTypeIds)
    goalBank.goals = goalBank.goals.map((g) => (g.id === id ? { ...g, ...patch } : g))
  })
  vi.mocked(goals.deleteGoal).mockReset().mockImplementation(async (_db, id) => {
    goalBank.goals = goalBank.goals
      .filter((g) => g.id !== id)
      .map((g) => (g.parentId === id ? { ...g, parentId: null } : g))
  })
}

/** Uma meta de número da semana de 21 de dezembro, com progresso à mão. */
export const meta = (id: string, title: string, extra: Partial<Goal> = {}): Goal => ({
  id, title, layer: 'week', period: '2026-12-21', kind: 'number', target: 5, unit: 'vezes',
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: [], autoMode: null, ...extra,
})

import type { GoalLayer } from '../../domain/goals'

export const LAYERS: { value: GoalLayer; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
]

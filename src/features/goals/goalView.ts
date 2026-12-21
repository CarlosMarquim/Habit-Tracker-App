import { formatNumber } from '../../domain/format'
import { isAutomatic, isGoalComplete, type AutoProgress, type Goal } from '../../domain/goals'

export interface GoalView {
  /** `null` nas metas de concluir. `max` é `null` sem alvo. */
  progress: { value: number; max: number | null; text: string } | null
  complete: boolean
  /** Tudo o que se lê embaixo da meta, na ordem. */
  notes: string[]
  /** Qual das `notes` avisa que o planejado não chega ao alvo. */
  warning: string | null
  /** Qual das `notes` diz de onde vem a soma. */
  source: string | null
}

function withUnit(text: string, unit: string | null): string {
  return unit ? `${text} ${unit}` : text
}

/** O que uma meta mostra na tela. `auto` só existe nas metas somadas da agenda. */
export function goalView(goal: Goal, auto: AutoProgress | null, typeNames: ReadonlyMap<string, string>, periodEnded: boolean): GoalView {
  const complete = isGoalComplete(goal, auto?.done)
  const hours = goal.autoMode === 'hours'
  /** Na meta automática a unidade segue o modo: 'h', 'vezes' ou, para um só, 'vez'. */
  const unitFor = (count: number) => (auto === null ? goal.unit : hours ? 'h' : count === 1 ? 'vez' : 'vezes')

  let progress: GoalView['progress'] = null
  if (goal.kind === 'number') {
    const value = auto?.done ?? goal.manualProgress
    const numbers = goal.target === null ? formatNumber(value) : `${formatNumber(value)} / ${formatNumber(goal.target)}`
    progress = { value, max: goal.target, text: withUnit(numbers, unitFor(goal.target ?? value)) }
  }

  let planned: string | null = null
  let warning: string | null = null
  if (auto !== null && !periodEnded) {
    const amount = (n: number) => withUnit(formatNumber(n), hours ? 'h' : null)
    planned = `Planejado: ${withUnit(formatNumber(auto.planned), unitFor(auto.planned))} (${amount(auto.done)} ${auto.done === 1 ? 'feita' : 'feitas'} e ${amount(auto.planned - auto.done)} por fazer)`
    if (auto.shortfall && goal.target !== null) warning = `O planejado não chega a ${withUnit(formatNumber(goal.target), unitFor(goal.target))}.`
  }

  let source: string | null = null
  if (isAutomatic(goal)) {
    const names = [...typeNames].filter(([id]) => goal.linkedTypeIds.includes(id)).map(([, name]) => name)
    if (names.length > 0) source = `Somado da agenda: ${names.join(', ')}`
  }

  const status = complete ? 'Concluída' : periodEnded ? 'Não concluída' : null
  return { progress, complete, notes: [planned, warning, source, status].filter((note) => note !== null), warning, source }
}

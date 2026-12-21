import { useId } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import { periodTitle } from '../../domain/format'
import { periodDays, type Goal } from '../../domain/goals'
import type { GoalView } from './goalView'
import { useLinkedGoals } from './useGoalLinks'

/** As metas ligadas a uma meta do mês ou do ano, e como está cada uma (MetasMes, MetasAno). Sem nenhuma, não aparece. */
export function ChildGoals({ goal: parent }: { goal: Goal }) {
  const titleId = useId()
  const today = useToday()
  const { queries, goals, view } = useLinkedGoals(parent)

  function status(goal: Goal, { complete, progress }: GoalView): string {
    if (complete) return 'Concluída'
    if (progress) return progress.text
    return periodDays(goal.layer, goal.period).to < today ? 'Não concluída' : 'Em aberto'
  }
  /** Metas trazidas de um período para o outro têm o mesmo título. */
  const repeated = (goal: Goal) => goals.some((other) => other.id !== goal.id && other.title === goal.title)

  return (
    <QueryBoundary queries={queries} skeleton={null}>
      {goals.length === 0 ? null : (
        <div className="mt-1 flex flex-col gap-1.5">
          <p id={titleId} className="lm-card__eyebrow mb-0">Ligadas a esta meta</p>
          <ul aria-labelledby={titleId} className="m-0 flex list-none flex-col gap-1.5 p-0">
            {goals.map((goal) => (
              <li key={goal.id} className="flex min-h-7 items-center justify-between gap-2.5 text-subhead">
                <span className="min-w-0 wrap-anywhere">
                  {goal.title}
                  {repeated(goal) ? <span className="text-footnote text-label-2"> ({periodTitle(goal.layer, goal.period, today)})</span> : null}
                </span>
                <span className="max-w-1/2 flex-none text-right text-footnote text-label-2 wrap-anywhere">{status(goal, view(goal))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </QueryBoundary>
  )
}

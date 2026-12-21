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
  const { query, linked } = useLinkedGoals(parent)

  function status(goal: Goal, { complete, progress }: GoalView): string {
    if (complete) return 'Concluída'
    if (progress) return progress.text
    return periodDays(goal.layer, goal.period).to < today ? 'Não concluída' : 'Em aberto'
  }
  /** Metas trazidas de um período para o outro têm o mesmo título. */
  const repeated = (goal: Goal) => linked.some(({ goal: other }) => other.id !== goal.id && other.title === goal.title)

  return (
    <QueryBoundary queries={[query]} skeleton={null}>
      {linked.length === 0 ? null : (
        <div className="mt-1 flex flex-col gap-1.5">
          <p id={titleId} className="lm-card__eyebrow mb-0">Ligadas a esta meta</p>
          <ul aria-labelledby={titleId} className="m-0 flex list-none flex-col gap-1.5 p-0">
            {linked.map(({ goal, view, retry }) => (
              <li key={goal.id} className="flex min-h-7 items-center justify-between gap-2.5 text-subhead">
                <span className="min-w-0 wrap-anywhere">
                  {goal.title}
                  {repeated(goal) ? <span className="text-footnote text-label-2"> ({periodTitle(goal.layer, goal.period, today)})</span> : null}
                </span>
                <span className="max-w-1/2 flex-none text-right text-footnote text-label-2 wrap-anywhere">{view ? status(goal, view) : retry ? 'Não carregou' : null}</span>
                {retry ? (
                  <button
                    type="button"
                    className="min-h-11 flex-none cursor-pointer rounded-tile border-0 bg-transparent p-0 text-footnote font-semibold text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                    aria-label={`Tentar de novo: ${goal.title}`}
                    onClick={retry}
                  >
                    Tentar de novo
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </QueryBoundary>
  )
}

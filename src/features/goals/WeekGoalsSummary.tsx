import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import type { CalendarDate } from '../../domain/dates'
import type { Goal } from '../../domain/goals'
import { Card } from '../../ui/Card'
import { Icon } from '../../ui/Icon'
import { ProgressBar } from '../../ui/ProgressBar'
import { SectionTitle } from '../../ui/SectionTitle'
import { GoalCheck } from './GoalCard'
import type { GoalView } from './goalView'
import { useGoals } from './useGoals'

export interface WeekGoalsSummaryProps {
  weekStart: CalendarDate
  /** Na Agenda não há atalho para o mês e, sem metas, a seção não aparece. */
  place?: 'today' | 'agenda'
}

/** As metas de uma semana, resumidas, em Hoje (Main, HojeVazio) e na Agenda. */
export function WeekGoalsSummary({ weekStart, place = 'today' }: WeekGoalsSummaryProps): ReactNode {
  const { queries, goals, view, toggle } = useGoals('week', weekStart)
  const inToday = place === 'today'
  const count = goals.length
  return (
    <QueryBoundary queries={queries} skeleton={null}>
      {inToday || count > 0 ? (
        // relative: em Hoje, fica acima da luz de fundo, que é absoluta
        <div className="relative flex flex-col gap-3">
          <SectionTitle title={inToday ? 'Metas da semana' : 'Metas desta semana'} detail={count === 0 ? undefined : `${count} ${count === 1 ? 'meta' : 'metas'}`} />
          {count === 0 ? (
            <>
              <p className="m-0 px-0.5 text-subhead text-label-3">Nenhuma meta. Defina uma em Metas.</p>
              <MonthLink />
            </>
          ) : (
            <Card>
              <div className="flex flex-col gap-3.5">
                {goals.map((goal) => (
                  <SummaryRow key={goal.id} goal={goal} view={view(goal)} onToggle={() => toggle(goal)} />
                ))}
                {inToday ? <MonthLink /> : null}
              </div>
            </Card>
          )}
        </div>
      ) : null}
    </QueryBoundary>
  )
}

function SummaryRow({ goal, view: { progress }, onToggle }: { goal: Goal; view: GoalView; onToggle: () => void }) {
  if (progress === null) {
    return (
      <div className="flex items-center gap-1">
        <GoalCheck goal={goal} onToggle={onToggle} />
        <span className="min-w-0 flex-1 text-subhead text-label wrap-anywhere">{goal.title}</span>
      </div>
    )
  }
  if (progress.max === null) {
    return (
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-subhead text-label wrap-anywhere">{goal.title}</span>
        <span className="lm-prog__val">{progress.text}</span>
      </div>
    )
  }
  return <ProgressBar className="wrap-anywhere" label={goal.title} value={progress.value} max={progress.max} valueText={progress.text} format={() => progress.text} />
}

function MonthLink() {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className="flex min-h-11 cursor-pointer items-center justify-center gap-0.5 rounded-tile border-0 bg-transparent p-0 text-subhead font-semibold text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onClick={() => void navigate('/metas?camada=mes')}
    >
      Metas do mês
      <Icon name="seta" size={16} />
    </button>
  )
}

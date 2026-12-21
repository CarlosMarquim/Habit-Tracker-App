import type { ReactNode } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import { groupTasks, urgentTasks } from '../../domain/tasks'
import { TaskGroupSection } from './TaskGroupSection'
import { useTasks } from './useTasks'

/** Tarefas atrasadas, de hoje e de amanhã, na tela Hoje. Sem nenhuma, a seção não aparece. */
export function UrgentTasks(): ReactNode {
  const today = useToday()
  const { query, tasks, complete } = useTasks()
  const urgent = urgentTasks(tasks, today)
  const groups = groupTasks(urgent, today)
  return (
    <QueryBoundary queries={[query]} skeleton={null}>
      {urgent.length > 0 ? (
        // relative: fica acima da luz de fundo, que é absoluta
        <div className="relative flex flex-col gap-3">
          <div className="mx-0.5 mt-3.5 -mb-0.5 flex items-baseline justify-between gap-2">
            <h2 className="text-title-3 font-bold">Tarefas</h2>
            <span className="font-rounded text-footnote text-label-2 tabular-nums">{urgent.length === 1 ? '1 urgente' : `${urgent.length} urgentes`}</span>
          </div>
          {(['overdue', 'today', 'tomorrow'] as const).map((group) => (
            <TaskGroupSection key={group} group={group} tasks={groups[group]} today={today} heading="h3" onComplete={complete} />
          ))}
        </div>
      ) : null}
    </QueryBoundary>
  )
}

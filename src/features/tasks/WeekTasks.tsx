import type { ReactNode } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import { addDays, type CalendarDate } from '../../domain/dates'
import { dueLabel } from '../../domain/format'
import { tasksDueBetween } from '../../domain/tasks'
import { SectionTitle } from '../../ui/SectionTitle'
import { TaskRow } from '../../ui/TaskRow'
import { useTasks } from './useTasks'

/** As tarefas pendentes que vencem numa semana, na Agenda. Sem nenhuma, a seção não aparece. */
export function WeekTasks({ weekStart }: { weekStart: CalendarDate }): ReactNode {
  const today = useToday()
  const { query, tasks, complete } = useTasks()
  const due = tasksDueBetween(tasks, weekStart, addDays(weekStart, 6))
  return (
    <QueryBoundary queries={[query]} skeleton={null}>
      {due.length > 0 ? <SectionTitle title="Tarefas que vencem nela" detail={String(due.length)} /> : null}
      {due.map((task) => (
        <TaskRow
          key={task.id}
          title={task.title}
          due={task.due === null ? undefined : dueLabel(task.due, today)}
          overdue={task.due !== null && task.due < today}
          onToggle={() => complete(task)}
        />
      ))}
    </QueryBoundary>
  )
}

import { useId } from 'react'
import type { CalendarDate } from '../../domain/dates'
import { dueLabel } from '../../domain/format'
import type { Task, TaskGroup } from '../../domain/tasks'
import { TaskRow } from '../../ui/TaskRow'

const GROUP_TITLES: Record<Exclude<TaskGroup, 'done'>, string> = {
  overdue: 'Ficaram para trás',
  today: 'Hoje',
  tomorrow: 'Amanhã',
  thisWeek: 'Esta semana',
  later: 'Mais tarde',
  noDate: 'Sem prazo',
}

export interface TaskGroupSectionProps {
  group: Exclude<TaskGroup, 'done'>
  tasks: Task[]
  today: CalendarDate
  /** `h3` quando o grupo fica dentro de outra seção, como em Hoje. */
  heading?: 'h2' | 'h3'
  onComplete: (task: Task) => void
  onOpen?: (task: Task) => void
}

/** Um grupo de tarefas por prazo. Vazio, não aparece. */
export function TaskGroupSection({ group, tasks, today, heading: Heading = 'h2', onComplete, onOpen }: TaskGroupSectionProps) {
  const titleId = useId()
  if (tasks.length === 0) return null
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <Heading id={titleId} className="lm-group__title -mb-1">{GROUP_TITLES[group]}</Heading>
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          title={task.title}
          due={task.due === null ? undefined : dueLabel(task.due, today)}
          overdue={group === 'overdue'}
          onToggle={() => onComplete(task)}
          onOpen={onOpen && (() => onOpen(task))}
        />
      ))}
    </section>
  )
}

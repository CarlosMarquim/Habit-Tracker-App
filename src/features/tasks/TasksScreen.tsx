import { useRef, useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useMediaQuery } from '../../app/useMediaQuery'
import { useToday } from '../../app/useToday'
import type { TaskPatch } from '../../data/tasks'
import { completedLabel } from '../../domain/format'
import { groupTasks, TASK_GROUP_ORDER, type Task } from '../../domain/tasks'
import { EmptyState } from '../../ui/EmptyState'
import { ListGroup } from '../../ui/ListGroup'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Skeleton } from '../../ui/Skeleton'
import { TaskRow } from '../../ui/TaskRow'
import { EditTaskSheet } from './EditTaskSheet'
import { TaskGroupSection } from './TaskGroupSection'
import { useTasks } from './useTasks'

export function TasksScreen() {
  const today = useToday()
  // Sem o botão flutuante (+), quem anota é o botão da lateral.
  const wide = useMediaQuery('(min-width: 1024px)')
  const { query, tasks, complete, reopen } = useTasks()
  const [editing, setEditing] = useState<{ task: Task; unsaved?: TaskPatch } | null>(null)
  /** Edições que falharam com a folha já fechada, por tarefa. */
  const unsaved = useRef(new Map<string, TaskPatch>())

  function open(task: Task) {
    setEditing({ task, unsaved: unsaved.current.get(task.id) })
    unsaved.current.delete(task.id)
  }

  /** Junta o que falhou com o que já estava guardado: uma segunda falha não apaga a primeira. */
  function keepUnsaved(id: string, patch: TaskPatch) {
    const all = { ...unsaved.current.get(id), ...patch }
    unsaved.current.set(id, all)
    // A folha desta tarefa já foi aberta de novo: os campos voltam para ela.
    setEditing((open) => (open?.task.id === id ? { ...open, unsaved: all } : open))
  }

  /** O que foi gravado já não está pendente. */
  function forget(id: string, saved: TaskPatch) {
    const rest = { ...unsaved.current.get(id) }
    for (const key of Object.keys(saved) as (keyof TaskPatch)[]) delete rest[key]
    if (Object.keys(rest).length > 0) unsaved.current.set(id, rest)
    else unsaved.current.delete(id)
  }

  const groups = groupTasks(tasks, today)
  return (
    <>
      <ScreenHeader title="Tarefas" />
      <QueryBoundary queries={[query]} skeleton={<Skeleton variant="lista" />}>
        {tasks.length === 0 ? <EmptyState icon="tarefas" text={wide ? 'Nada anotado. Use o botão “Anotar tarefa” para tirar uma tarefa da cabeça.' : 'Nada anotado. Toque no + para tirar uma tarefa da cabeça.'} /> : null}
        {TASK_GROUP_ORDER.map((group) =>
          group === 'done' ? null : (
            <TaskGroupSection key={group} group={group} tasks={groups[group]} today={today} onComplete={complete} onOpen={open} />
          ),
        )}
        {groups.done.length > 0 ? (
          <ListGroup collapsible defaultOpen={false} title={`Concluídas · ${groups.done.length}`}>
            {groups.done.map((task) => (
              <TaskRow
                key={task.id}
                title={task.title}
                due={task.completedOn === null ? undefined : completedLabel(task.completedOn, today)}
                done
                onToggle={() => reopen(task)}
                onOpen={() => open(task)}
              />
            ))}
          </ListGroup>
        ) : null}
      </QueryBoundary>
      {editing ? (
        <EditTaskSheet
          task={editing.task}
          current={tasks.find((t) => t.id === editing.task.id) ?? editing.task}
          unsaved={editing.unsaved}
          onUnsaved={(patch) => keepUnsaved(editing.task.id, patch)}
          onSaved={(patch) => forget(editing.task.id, patch)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  )
}

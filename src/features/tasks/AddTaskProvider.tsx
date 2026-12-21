import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type ReactNode } from 'react'
import type { Task } from '../../domain/tasks'
import { newId } from '../../lib/id'
import { TaskSheet } from './TaskSheet'
import { AddTaskContext } from './useAddTask'
import { useTaskActions } from './useTasks'

const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'

/**
 * A folha de anotar (TarefaAnotar). Fica acima das rotas: anotar fecha a folha na hora, e a falha pode
 * chegar quando a pessoa já está em outra tela.
 */
export function AddTaskProvider({ children }: { children: ReactNode }) {
  const { add, update } = useTaskActions()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<Task | null>(null)
  // O mesmo que `draft`, mas já atualizado quando duas falhas chegam juntas.
  const current = useRef<Task | null>(null)
  /** Tarefas que não foram salvas e esperam a folha abrir de novo. */
  const unsaved = useRef<Task[]>([])

  function show(task: Task | null) {
    current.current = task
    setDraft(task)
  }

  /** A gravação pode ter dado certo e só a resposta ter se perdido: a releitura da lista mostra isso. */
  function isSaved(task: Task) {
    return !!queryClient.getQueryData<Task[]>(['tasks'])?.some((t) => t.id === task.id)
  }

  function open() {
    unsaved.current = unsaved.current.filter((task) => !isSaved(task))
    // O id nasce com a folha: enviar duas vezes, ou de novo depois de falhar, grava a mesma tarefa.
    show(unsaved.current.shift() ?? { id: newId(), title: '', due: null, createdAt: new Date().toISOString(), completedOn: null })
  }

  async function submit(task: Task) {
    show(null)
    try {
      if (isSaved(task)) await update(task.id, { title: task.title, due: task.due })
      else await add(task)
    } catch {
      if (current.current || document.querySelector(OPEN_DIALOG)) unsaved.current.push(task)
      else show(task)
    }
  }

  return (
    <AddTaskContext value={open}>
      {children}
      {draft ? (
        <TaskSheet
          title="Nova tarefa"
          submitLabel="Anotar tarefa"
          stored={draft}
          initial={draft}
          focusTitle
          onSubmit={(fields) => void submit({ ...draft, ...fields })}
          onClose={() => show(null)}
        />
      ) : null}
    </AddTaskContext>
  )
}

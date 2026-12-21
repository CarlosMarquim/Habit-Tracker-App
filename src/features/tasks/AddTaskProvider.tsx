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
  const { add } = useTaskActions()
  const [draft, setDraft] = useState<Task | null>(null)
  // O mesmo que `draft`, mas já atualizado quando duas falhas chegam juntas.
  const current = useRef<Task | null>(null)
  /** Tarefas que não foram salvas e esperam a folha abrir de novo. */
  const unsaved = useRef<Task[]>([])

  function show(task: Task | null) {
    current.current = task
    setDraft(task)
  }

  function open() {
    // O id nasce com a folha: enviar duas vezes, ou de novo depois de falhar, grava a mesma tarefa.
    show(unsaved.current.shift() ?? { id: newId(), title: '', due: null, createdAt: new Date().toISOString(), completedOn: null })
  }

  async function submit(task: Task) {
    show(null)
    try {
      await add(task)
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
          initial={draft}
          focusTitle
          onSubmit={(fields) => void submit({ ...draft, ...fields })}
          onClose={() => show(null)}
        />
      ) : null}
    </AddTaskContext>
  )
}

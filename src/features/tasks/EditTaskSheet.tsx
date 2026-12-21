import { useRef, useState } from 'react'
import type { TaskPatch } from '../../data/tasks'
import type { Task } from '../../domain/tasks'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { TaskSheet, type TaskFields } from './TaskSheet'
import { useTaskActions } from './useTasks'

export interface EditTaskSheetProps {
  task: Task
  /** Edição desta tarefa que falhou com a folha já fechada: volta para os campos. */
  unsaved?: TaskPatch
  onUnsaved: (patch: TaskPatch) => void
  onClose: () => void
}

/**
 * Editar e apagar (TarefaEditar, TarefaApagar). A folha espera o banco responder, mas sempre dá para
 * fechá-la: sem internet a resposta pode demorar.
 */
export function EditTaskSheet({ task, unsaved, onUnsaved, onClose }: EditTaskSheetProps) {
  const { update, remove } = useTaskActions()
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const [confirming, setConfirming] = useState(false)
  // Fechada durante a gravação, a resposta não pode fechar outra folha aberta depois.
  const closed = useRef(false)

  function close() {
    closed.current = true
    onClose()
  }

  async function save({ title, due }: TaskFields) {
    const patch: TaskPatch = {}
    if (title !== task.title) patch.title = title
    if (due !== task.due) patch.due = due
    if (Object.keys(patch).length === 0) return close()
    setBusy('saving')
    try {
      await update(task.id, patch)
      if (!closed.current) close()
    } catch {
      // o aviso e o desfazer já foram feitos por useOptimistic
      if (closed.current) onUnsaved(patch)
      else setBusy(null)
    }
  }

  async function erase() {
    setConfirming(false)
    setBusy('deleting')
    try {
      await remove(task)
      if (!closed.current) close()
    } catch {
      setBusy(null)
    }
  }

  return (
    <TaskSheet
      title="Editar tarefa"
      submitLabel="Salvar"
      initial={{ ...task, ...unsaved }}
      saving={busy === 'saving'}
      disabled={busy !== null}
      onSubmit={(fields) => void save(fields)}
      onClose={close}
    >
      <Button variant="destructive" fullWidth loading={busy === 'deleting'} loadingLabel="Apagando..." disabled={busy !== null} onClick={() => setConfirming(true)}>
        Apagar tarefa
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Apagar esta tarefa?"
        text={`“${task.title}” sai da lista e não volta.`}
        confirmLabel="Apagar tarefa"
        onCancel={() => setConfirming(false)}
        onConfirm={() => void erase()}
      />
    </TaskSheet>
  )
}

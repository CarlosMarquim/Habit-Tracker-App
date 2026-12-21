import { useRef, useState } from 'react'
import type { TaskPatch } from '../../data/tasks'
import type { Task } from '../../domain/tasks'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { TaskSheet, type TaskFields } from './TaskSheet'
import { useTaskActions } from './useTasks'

export interface EditTaskSheetProps {
  /** A tarefa como estava ao abrir a folha. */
  task: Task
  /** A tarefa como está agora na lista. */
  current: Task
  /** Edição desta tarefa que falhou com a folha já fechada: volta para os campos. */
  unsaved?: TaskPatch
  /** `null`: uma gravação mais nova deu certo, e o que tinha falhado já não vale. */
  onUnsaved: (patch: TaskPatch | null) => void
  onClose: () => void
}

/**
 * Editar e apagar (TarefaEditar, TarefaApagar). A folha espera o banco responder, mas sempre dá para
 * fechá-la: sem internet a resposta pode demorar.
 */
export function EditTaskSheet({ task, current, unsaved, onUnsaved, onClose }: EditTaskSheetProps) {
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
    // Compara com a lista de agora, e não com a da abertura: ela podia mostrar uma edição que depois falhou.
    const patch: TaskPatch = {}
    if (title !== current.title) patch.title = title
    if (due !== current.due) patch.due = due
    if (Object.keys(patch).length === 0) return close()
    setBusy('saving')
    try {
      await update(task.id, patch)
      onUnsaved(null)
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

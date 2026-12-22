import { useRef, useState } from 'react'
import { useChangedFields } from '../../app/useChangedFields'
import type { TaskPatch } from '../../data/tasks'
import type { Task } from '../../domain/tasks'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { TaskSheet, type TaskFields } from './TaskSheet'
import { useTaskActions } from './useTasks'
import { NeedsInternet } from '../offline/NeedsInternet'

export interface EditTaskSheetProps {
  /** A tarefa como estava ao abrir a folha: dá o id e o texto da pergunta de apagar. */
  task: Task
  /** A tarefa como está agora na lista. O que a pessoa não mexeu acompanha isto. */
  current: Task
  /** Edição desta tarefa que falhou com a folha já fechada: volta para os campos. */
  unsaved?: TaskPatch
  /** A folha foi fechada e a gravação falhou: estes campos voltam na próxima abertura. */
  onUnsaved: (patch: TaskPatch) => void
  /** Uma gravação deu certo: o que tinha falhado nestes campos já não vale. */
  onSaved: (patch: TaskPatch) => void
  onClose: () => void
}

/**
 * Editar e apagar (TarefaEditar, TarefaApagar). A folha espera o banco responder, mas sempre dá para
 * fechá-la: sem internet a resposta pode demorar.
 */
export function EditTaskSheet({ task, current, unsaved, onUnsaved, onSaved, onClose }: EditTaskSheetProps) {
  const { update, remove } = useTaskActions()
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const [confirming, setConfirming] = useState(false)
  // Fechada durante a gravação, a resposta não pode fechar outra folha aberta depois.
  const closed = useRef(false)
  const { changes, failed } = useChangedFields<TaskFields>()

  function close() {
    closed.current = true
    onClose()
  }

  async function save(fields: Partial<TaskFields>) {
    // Só o que a pessoa mexeu e difere da lista de agora (ou já foi numa gravação que falhou).
    const patch = changes(fields, current)
    if (Object.keys(patch).length === 0) return close()
    setBusy('saving')
    try {
      await update(task.id, patch)
      onSaved(patch)
      if (!closed.current) close()
    } catch {
      // o aviso e o desfazer já foram feitos por useOptimistic
      failed(patch)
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
      stored={current}
      initial={unsaved}
      saving={busy === 'saving'}
      disabled={busy !== null}
      onSubmit={(fields) => void save(fields)}
      onClose={close}
    >
      <Button variant="destructive" fullWidth loading={busy === 'deleting'} loadingLabel="Apagando..." disabled={busy !== null} onClick={() => setConfirming(true)}>
        Apagar tarefa
      </Button>
      <NeedsInternet inSheet text="Para editar ou apagar a tarefa, conecte-se à internet." />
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

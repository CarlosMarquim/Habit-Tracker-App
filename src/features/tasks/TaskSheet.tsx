import { useId, useState, type ReactNode } from 'react'
import { useToday } from '../../app/useToday'
import type { Task } from '../../domain/tasks'
import { Button } from '../../ui/Button'
import { DateField } from '../../ui/DateField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'

export type TaskFields = Pick<Task, 'title' | 'due'>

const TITLE_MAX = 200

export interface TaskSheetProps {
  title: string
  /** O botão grande embaixo. Sem ele, quem envia é o Salvar do topo. */
  submitLabel?: string
  /** Só vale ao montar: cada abertura da folha é uma montagem nova. */
  initial: TaskFields
  /** Põe o cursor no título ao abrir. */
  focusTitle?: boolean
  saving?: boolean
  /** Outra gravação em andamento: não dá para enviar. */
  disabled?: boolean
  onSubmit: (fields: TaskFields) => void
  onClose: () => void
  children?: ReactNode
}

/** A folha de tarefa, usada para anotar e para editar. */
export function TaskSheet({ title: sheetTitle, submitLabel, initial, focusTitle, saving, disabled, onSubmit, onClose, children }: TaskSheetProps) {
  const formId = useId()
  const today = useToday()
  const locked = saving || disabled
  const [title, setTitle] = useState(initial.title)
  const [due, setDue] = useState(initial.due)
  const [error, setError] = useState<string | undefined>()

  function submit() {
    if (locked) return
    const trimmed = title.trim()
    if (trimmed === '') setError('Dê um título à tarefa.')
    else onSubmit({ title: trimmed, due })
  }

  return (
    <Sheet
      title={sheetTitle}
      open
      onClose={onClose}
      focusField={focusTitle}
      saveForm={submitLabel ? undefined : formId}
      saveLabel={saving ? 'Salvando...' : 'Salvar'}
      saveDisabled={locked}
    >
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <TextField
          label="Título"
          value={title}
          maxLength={TITLE_MAX}
          error={error}
          disabled={locked}
          autoComplete="off"
          onChange={(value) => {
            setTitle(value)
            setError(undefined)
          }}
        />
        <DateField value={due} today={today} onChange={setDue} disabled={locked} />
        {submitLabel ? <Button type="submit" size="lg" fullWidth loading={saving} disabled={disabled}>{submitLabel}</Button> : null}
      </form>
      {children}
    </Sheet>
  )
}

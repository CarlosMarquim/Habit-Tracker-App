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
  /** Como a tarefa está agora. O que a pessoa não mexeu acompanha isto. */
  stored: TaskFields
  /** O que já conta como mexido. Se mudar com a folha aberta (uma gravação anterior falhou), o que a pessoa não mexeu passa a valer. */
  initial?: Partial<TaskFields>
  /** Põe o cursor no título ao abrir. */
  focusTitle?: boolean
  saving?: boolean
  /** Outra gravação em andamento: não dá para enviar. */
  disabled?: boolean
  /** Só o que a pessoa mexeu; o título já vem sem espaços nas pontas. */
  onSubmit: (fields: Partial<TaskFields>) => void
  onClose: () => void
  children?: ReactNode
}

/** A folha de tarefa, usada para anotar e para editar. */
export function TaskSheet({ title: sheetTitle, submitLabel, stored, initial, focusTitle, saving, disabled, onSubmit, onClose, children }: TaskSheetProps) {
  const formId = useId()
  const today = useToday()
  const locked = saving || disabled
  const [touched, setTouched] = useState<Partial<TaskFields>>(initial ?? {})
  const [seen, setSeen] = useState(initial)
  if (initial !== seen) {
    setSeen(initial)
    setTouched((current) => ({ ...initial, ...current }))
  }
  const { title, due }: TaskFields = { ...stored, ...touched }
  const [error, setError] = useState<string | undefined>()

  function submit() {
    if (locked) return
    const trimmed = title.trim()
    if (trimmed === '') setError('Dê um título à tarefa.')
    else onSubmit(touched.title === undefined ? touched : { ...touched, title: trimmed })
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
            setTouched((current) => ({ ...current, title: value }))
            setError(undefined)
          }}
        />
        <DateField value={due} today={today} onChange={(value) => setTouched((current) => ({ ...current, due: value }))} disabled={locked} />
        {submitLabel ? <Button type="submit" size="lg" fullWidth loading={saving} disabled={disabled}>{submitLabel}</Button> : null}
      </form>
      {children}
    </Sheet>
  )
}

import { useState } from 'react'
import { useToday } from '../../app/useToday'
import type { HabitRecord } from '../../data/records'
import { canDeleteHabit } from '../../domain/habits'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { HABIT_ICONS } from '../../ui/habitIcons'
import type { IconName } from '../../ui/Icon'
import { IconPicker } from '../../ui/IconPicker'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { useHabitActions } from './useHabitActions'

export interface HabitSheetProps {
  open: boolean
  /** O hábito que está sendo editado; sem ele, a folha cria um novo. */
  habit: HabitRecord | null
  onClose: () => void
}

const NAME_MAX = 60

/** Folha de criar e de editar hábito (HabitoCriar, HabitoEditar, HabitoEditarHoje, HabitoApagar). */
export function HabitSheet({ open, habit, onClose }: HabitSheetProps) {
  return (
    <Sheet title={habit ? 'Editar hábito' : 'Novo hábito'} open={open} onClose={onClose}>
      {open ? <HabitForm key={habit?.id ?? 'novo'} habit={habit} onClose={onClose} /> : null}
    </Sheet>
  )
}

function HabitForm({ habit, onClose }: { habit: HabitRecord | null; onClose: () => void }) {
  const today = useToday()
  const { create, update, archive, remove } = useHabitActions()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState<IconName>((habit?.icon as IconName | undefined) ?? HABIT_ICONS[0])
  const [target, setTarget] = useState(habit?.targetText ?? '')
  const [error, setError] = useState<string | undefined>()
  const [confirming, setConfirming] = useState(false)

  function submit() {
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Dê um nome ao hábito.')
      return
    }
    const targetText = target.trim() === '' ? null : target.trim()
    if (habit) update({ ...habit, name: trimmed, icon, targetText })
    else void create([{ name: trimmed, icon, targetText }])
    onClose()
  }

  return (
    <>
      <form
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <TextField
          label="Nome"
          value={name}
          placeholder="Ex.: Rezar"
          maxLength={NAME_MAX}
          error={error}
          autoComplete="off"
          onChange={(value) => {
            setName(value)
            setError(undefined)
          }}
        />
        <div className="grid gap-2">
          <p className="m-0 text-footnote font-semibold text-label-2">Ícone</p>
          <IconPicker value={icon} onChange={setIcon} />
        </div>
        <TextField label="Meta (opcional)" value={target} placeholder="Ex.: 15 minutos" autoComplete="off" onChange={setTarget} />
        <Button type="submit" size="lg" fullWidth>{habit ? 'Salvar' : 'Criar hábito'}</Button>
      </form>
      {habit ? (
        <>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              archive(habit)
              onClose()
            }}
          >
            Arquivar hábito
          </Button>
          <p className="lm-sheet__note">Arquivar pausa o hábito. O histórico fica.</p>
          {canDeleteHabit(habit, today) ? (
            <>
              <Button variant="destructive" fullWidth onClick={() => setConfirming(true)}>Apagar hábito</Button>
              <p className="lm-sheet__note">Criado hoje. A partir de amanhã, só dá para arquivar.</p>
              <ConfirmDialog
                open={confirming}
                title="Apagar este hábito?"
                text={`“${habit.name}” some da lista, com a marcação de hoje. Não dá para desfazer.`}
                confirmLabel="Apagar hábito"
                onCancel={() => setConfirming(false)}
                onConfirm={() => {
                  remove(habit)
                  setConfirming(false)
                  onClose()
                }}
              />
            </>
          ) : null}
        </>
      ) : null}
    </>
  )
}

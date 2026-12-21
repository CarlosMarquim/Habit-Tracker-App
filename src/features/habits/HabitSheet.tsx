import { useEffect, useId, useRef, useState } from 'react'
import { useToday } from '../../app/useToday'
import type { HabitRecord } from '../../data/records'
import type { HabitPatch } from '../../data/habits'
import { canDeleteHabit } from '../../domain/habits'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { HABIT_ICONS } from '../../ui/habitIcons'
import type { IconName } from '../../ui/Icon'
import { IconPicker } from '../../ui/IconPicker'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { useHabitActions, type HabitSuggestion } from './useHabitActions'

export interface HabitSheetProps {
  open: boolean
  /** O hábito que está sendo editado; sem ele, a folha cria um novo. */
  habit: HabitRecord | null
  /** Recebe o hábito novo no lugar do banco (primeiro uso). `false`: não deu, a folha fica aberta. */
  onCreate?: (item: HabitSuggestion) => Promise<boolean>
  onClose: () => void
}

const NAME_MAX = 60

/** Folha de criar e de editar hábito (HabitoCriar, HabitoEditar, HabitoEditarHoje, HabitoApagar). */
export function HabitSheet({ open, habit, onCreate, onClose }: HabitSheetProps) {
  return open ? <HabitForm key={habit?.id ?? 'novo'} habit={habit} onCreate={onCreate} onClose={onClose} /> : null
}

function HabitForm({ habit, onCreate, onClose }: Omit<HabitSheetProps, 'open'>) {
  const formId = useId()
  const today = useToday()
  const { create, update, archive, remove } = useHabitActions()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState<IconName>((habit?.icon as IconName | undefined) ?? HABIT_ICONS[0])
  const [target, setTarget] = useState(habit?.targetText ?? '')
  const [error, setError] = useState<string | undefined>()
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  // `saving` só muda no próximo desenho; a trava abaixo vale já no mesmo toque.
  const busy = useRef(false)
  // Se a folha foi fechada enquanto gravava, o resultado tardio não mexe em nada.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function submit() {
    if (busy.current) return
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Dê um nome ao hábito.')
      return
    }
    const targetText = target.trim() === '' ? null : target.trim()
    let write: Promise<boolean>
    if (habit) {
      const patch: HabitPatch = {}
      if (trimmed !== habit.name) patch.name = trimmed
      if (icon !== habit.icon) patch.icon = icon
      if (targetText !== habit.targetText) patch.targetText = targetText
      if (Object.keys(patch).length === 0) {
        onClose()
        return
      }
      write = update(habit.id, patch)
    } else {
      const item = { name: trimmed, icon, targetText }
      write = onCreate ? onCreate(item) : create([item])
    }
    busy.current = true
    setSaving(true)
    const saved = await write
    busy.current = false
    if (!mounted.current) return
    setSaving(false)
    if (saved) onClose() // se falhou, o texto fica e o aviso já apareceu
  }

  return (
    <Sheet
      title={habit ? 'Editar hábito' : 'Novo hábito'}
      open
      onClose={onClose}
      saveForm={habit ? formId : undefined}
      saveLabel={saving ? 'Salvando...' : 'Salvar'}
      saveDisabled={saving}
    >
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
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
        {habit ? null : <Button type="submit" size="lg" fullWidth disabled={saving}>Criar hábito</Button>}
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
    </Sheet>
  )
}

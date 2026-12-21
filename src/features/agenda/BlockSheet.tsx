import { useId, useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useChangedFields } from '../../app/useChangedFields'
import { isValidBlockTime, type Time } from '../../domain/agenda'
import type { Weekday } from '../../domain/dates'
import { shortWeekday } from '../../domain/format'
import { newId } from '../../lib/id'
import { Button } from '../../ui/Button'
import { ChipGroup } from '../../ui/ChipGroup'
import { Sheet } from '../../ui/Sheet'
import { Skeleton } from '../../ui/Skeleton'
import { TextField } from '../../ui/TextField'
import { BlockTypeSheet } from './BlockTypeSheet'
import { suggestedColor, useBlockTypes } from './useRoutine'
import { useSheetWrite, type SheetWrite } from './useSheetWrite'

export interface BlockDraft {
  /** Vazio enquanto nenhum tipo foi escolhido. Ao gravar é sempre um tipo que já está no banco. */
  typeId: string
  detail: string | null
  day: Weekday
  start: Time
  end: Time
}

export interface BlockSheetProps {
  open: boolean
  title: string
  /**
   * O bloco como está agora no cache ou, sem `typeId`, o começo de um novo. O que a pessoa não mexeu
   * acompanha o que mudar aqui com a folha aberta.
   */
  block: BlockDraft | null
  /**
   * As duas devolvem a promessa da gravação, e a folha espera por ela. Se falhar, a folha continua aberta
   * com o que foi preenchido; o aviso fica com quem grava. Se der certo, a folha chama `onClose`.
   */
  onCreate: (draft: BlockDraft) => Promise<void>
  /** Só com o que a pessoa mudou. Sem mudança, não é chamado. */
  onEdit: (patch: Partial<BlockDraft>) => Promise<void>
  onRemove?: () => void | Promise<void>
  removeLabel?: string
  onClose: () => void
}

const SUGGESTED_TYPES = ['Faculdade', 'Trabalho', 'Estudo', 'Treino']
const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]
const DETAIL_MAX = 100
const NO_TIME = 'Preencha o início e o fim.'
const NEW_BLOCK: BlockDraft = { typeId: '', detail: null, day: 1, start: '08:00', end: '09:00' }

/** Folha de criar e de editar bloco (BlocoAdicionar, BlocoEditar), da rotina base e da semana. */
export function BlockSheet({ open, ...props }: BlockSheetProps) {
  return open ? <OpenBlockSheet {...props} /> : null
}

function OpenBlockSheet({ title, onClose, ...form }: Omit<BlockSheetProps, 'open'>) {
  const formId = useId()
  const { query } = useBlockTypes()
  const { busy, run } = useSheetWrite(onClose)
  const editing = !!form.block?.typeId
  return (
    <Sheet
      title={title}
      open
      onClose={onClose}
      saveForm={editing ? formId : undefined}
      saveLabel={busy === 'save' ? 'Salvando...' : 'Salvar'}
      saveDisabled={busy !== null}
    >
      {/* Sem a lista carregada não dá para saber se a pessoa já tem tipos ou se é hora de sugerir. */}
      <QueryBoundary queries={[query]} skeleton={<Skeleton variant="lista" />}>
        <BlockForm {...form} formId={formId} editing={editing} busy={busy} run={run} />
      </QueryBoundary>
    </Sheet>
  )
}

interface BlockFormProps extends Omit<BlockSheetProps, 'open' | 'title' | 'onClose'>, SheetWrite {
  formId: string
  editing: boolean
}

function BlockForm({ block, onCreate, onEdit, onRemove, removeLabel = 'Remover bloco', formId, editing, busy, run }: BlockFormProps) {
  const { types, saveType } = useBlockTypes()
  const stored = block ?? NEW_BLOCK
  const [touched, setTouched] = useState<Partial<BlockDraft>>({})
  const draft: BlockDraft = { ...stored, ...touched }
  const { changes, failed } = useChangedFields<BlockDraft>()
  const [errors, setErrors] = useState<{ type?: string; start?: string; end?: string }>({})
  const [creatingType, setCreatingType] = useState(false)
  // As sugestões têm id fixo: se o tipo foi criado e o bloco falhou, tentar de novo usa o mesmo tipo.
  const [suggestions] = useState(() => SUGGESTED_TYPES.map((name) => ({ id: newId(), name })))

  const suggesting = types.every((type) => suggestions.some((s) => s.id === type.id))
  const options = suggesting ? suggestions : types

  function change(patch: Partial<BlockDraft>) {
    setTouched((current) => ({ ...current, ...patch }))
    setErrors({})
  }

  function submit() {
    const found: typeof errors = {}
    if (!options.some((option) => option.id === draft.typeId)) found.type = 'Escolha um tipo de bloco.'
    if (draft.start === '') found.start = NO_TIME
    if (draft.end === '') found.end = NO_TIME
    else if (draft.start !== '' && !isValidBlockTime(draft.start, draft.end)) found.end = 'O fim precisa ser depois do início.'
    setErrors(found)
    if (found.type || found.start || found.end) return

    const suggestion = types.some((type) => type.id === draft.typeId) ? undefined : suggestions.find((s) => s.id === draft.typeId)
    const fields = touched.detail === undefined ? touched : { ...touched, detail: touched.detail?.trim() || null }
    const patch = changes(fields, stored)
    void run(
      'save',
      async () => {
        if (suggestion) await saveType({ create: { ...suggestion, color: suggestedColor(types) } })
        if (!editing) await onCreate({ ...draft, ...fields })
        else if (Object.keys(patch).length > 0) await onEdit(patch)
      },
      { onError: () => failed(patch) },
    )
  }

  return (
    <>
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="grid gap-1">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 text-footnote text-label-2">Tipo de bloco</p>
            <button type="button" className="lm-textbtn lm-textbtn--strong text-subhead" disabled={busy !== null} onClick={() => setCreatingType(true)}>
              Novo tipo
            </button>
          </div>
          <ChipGroup
            label="Tipo de bloco"
            options={options.map((option) => ({ value: option.id, label: option.name }))}
            value={draft.typeId}
            disabled={busy !== null}
            onChange={(typeId) => change({ typeId })}
          />
          {errors.type ? <p role="alert" className="m-0 mt-1 text-footnote font-medium text-label">{errors.type}</p> : null}
        </div>
        <TextField
          label="Detalhe"
          value={draft.detail ?? ''}
          placeholder="Ex.: Corrida + Natação"
          maxLength={DETAIL_MAX}
          disabled={busy !== null}
          autoComplete="off"
          onChange={(detail) => change({ detail })}
        />
        <div className="grid gap-2">
          <p className="m-0 text-footnote text-label-2">Dia</p>
          <ChipGroup
            label="Dia"
            options={WEEKDAYS.map((day) => ({ value: String(day), label: shortWeekday(day) }))}
            value={String(draft.day)}
            disabled={busy !== null}
            onChange={(day) => change({ day: Number(day) as Weekday })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Início" type="time" value={draft.start} error={errors.start} disabled={busy !== null} onChange={(start) => change({ start })} />
          <TextField label="Fim" type="time" value={draft.end} error={errors.end} disabled={busy !== null} onChange={(end) => change({ end })} />
        </div>
        {editing ? null : <Button type="submit" size="lg" fullWidth loading={busy === 'save'} disabled={busy !== null}>Adicionar bloco</Button>}
      </form>
      {onRemove ? (
        <Button variant="destructive" fullWidth loading={busy === 'remove'} loadingLabel="Removendo..." disabled={busy !== null} onClick={() => void run('remove', onRemove)}>
          {removeLabel}
        </Button>
      ) : null}
      <BlockTypeSheet open={creatingType} type={null} onCreated={(type) => change({ typeId: type.id })} onClose={() => setCreatingType(false)} />
    </>
  )
}

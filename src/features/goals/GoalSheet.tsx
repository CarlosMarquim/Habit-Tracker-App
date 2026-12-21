import { useId, useRef, useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import type { GoalPatch } from '../../data/goals'
import { formatNumber, parseNumber } from '../../domain/format'
import { isAutomatic, periodDays, periodKey, type Goal, type GoalLayer } from '../../domain/goals'
import { Button } from '../../ui/Button'
import { ChipGroup } from '../../ui/ChipGroup'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { TextField } from '../../ui/TextField'
import { useBlockTypes } from '../agenda/useRoutine'
import { useSheetWrite } from '../agenda/useSheetWrite'
import { LAYERS } from './layers'
import { useGoalActions } from './useGoals'

const KINDS = [{ value: 'check', label: 'Concluir' }, { value: 'number', label: 'Número' }]
const MODES = [{ value: 'hours', label: 'Horas' }, { value: 'times', label: 'Vezes' }]
const TITLE_MAX = 200
const UNIT_MAX = 20
const TARGET_MAX = 12

/** O que a pessoa vê e muda na folha. */
interface Form {
  layer: GoalLayer
  kind: Goal['kind']
  title: string
  target: string
  unit: string
  fromAgenda: boolean
  typeIds: string[]
  mode: Goal['autoMode']
}

/** O que a folha grava. O progresso e a meta-mãe ficam como estão. */
type Fields = Required<Omit<GoalPatch, 'manualProgress' | 'done' | 'parentId'>>

const formOf = (goal: Goal): Form => ({
  layer: goal.layer,
  kind: goal.kind,
  title: goal.title,
  target: goal.target === null ? '' : formatNumber(goal.target),
  unit: goal.unit ?? '',
  fromAgenda: isAutomatic(goal),
  typeIds: goal.linkedTypeIds,
  mode: goal.autoMode,
})

function parseTarget(text: string): { value: number | null; error?: string } {
  if (text.trim() === '') return { value: null }
  const parsed = parseNumber(text)
  if (parsed === null) return { value: null, error: 'Use só números.' }
  const value = Math.round(parsed * 100) / 100 // o que a tela mostra
  return value > 0 ? { value } : { value: null, error: 'O alvo precisa ser maior que zero.' }
}

const sameValue = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((item) => b.includes(item)) : a === b

export interface GoalSheetProps {
  /** A meta como está agora na lista ou, para criar, uma em branco com o id já pronto. */
  goal: Goal
  creating: boolean
  /** Gravou com a folha aberta: em que camada e período a meta ficou. */
  onSaved: (layer: GoalLayer, period: string) => void
  onClose: () => void
}

/**
 * Folha de criar e de editar meta (MetaCriarConcluir, MetaCriarNumero, MetaCriarAgenda). Montar uma por
 * abertura. Guarda só o que a pessoa mexeu; o resto acompanha `goal`, que pode mudar em outro aparelho.
 */
export function GoalSheet({ goal, creating, onSaved, onClose }: GoalSheetProps) {
  const formId = useId()
  const today = useToday()
  const { save, remove } = useGoalActions()
  const { query: typesQuery, types } = useBlockTypes()
  const { busy, run } = useSheetWrite(onClose)
  const [touched, setTouched] = useState<Partial<Form>>({})
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [confirming, setConfirming] = useState(false)
  /** Campos de uma tentativa que falhou: podem ter chegado ao banco, então a próxima os manda de novo. */
  const unsure = useRef(new Set<keyof Fields>())

  const form: Form = { ...formOf(goal), ...touched }
  const isNumber = form.kind === 'number'
  const canSum = isNumber && form.layer === 'week'
  const summing = canSum && form.fromAgenda

  function change(patch: Partial<Form>) {
    setTouched((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(patch) as (keyof Form)[]) delete next[key]
      return next
    })
  }

  /** Em outra camada, a meta vai para o período de hoje, se hoje cai no que estava aberto, ou para o começo dele. */
  function periodIn(layer: GoalLayer): string {
    if (layer === goal.layer) return goal.period
    const { from, to } = periodDays(goal.layer, goal.period)
    return periodKey(layer, from <= today && today <= to ? today : from)
  }

  /** Os campos da meta, sem nada escondido do que a pessoa trocou. `null` se falta algo na folha. */
  function read(): Fields | null {
    const found: typeof errors = {}
    const title = form.title.trim()
    if (title === '') found.title = 'Dê um título à meta.'

    // O que não foi mexido sai igual ao que está guardado, sem passar pelo texto do campo.
    const target = touched.target === undefined ? { value: goal.target } : parseTarget(touched.target)
    if (isNumber && target.error) found.target = target.error
    const typeIds = touched.typeIds === undefined ? goal.linkedTypeIds : touched.typeIds.filter((id) => types.some((type) => type.id === id))
    if (summing && typeIds.length === 0) found.typeIds = 'Escolha ao menos um tipo de bloco.'
    if (summing && form.mode === null) found.mode = 'Escolha Horas ou Vezes.'
    setErrors(found)
    if (Object.keys(found).length > 0) return null

    // Na meta somada da agenda, a unidade é o modo.
    const manualUnit = touched.unit === undefined ? goal.unit : touched.unit.trim() || null
    const unit = summing ? (isAutomatic(goal) ? goal.unit : null) : manualUnit
    return {
      layer: form.layer,
      period: periodIn(form.layer),
      title: touched.title === undefined ? goal.title : title,
      kind: form.kind,
      target: isNumber ? target.value : null,
      unit: isNumber ? unit : null,
      autoMode: summing ? form.mode : null,
      linkedTypeIds: summing ? typeIds : [],
    }
  }

  function submit() {
    const fields = read()
    if (!fields) return
    const saved = () => onSaved(fields.layer, fields.period)
    if (creating) {
      void run('save', () => save({ create: { ...goal, ...fields } }), { onSaved: saved })
      return
    }
    const changed = (Object.keys(fields) as (keyof Fields)[]).filter((key) => unsure.current.has(key) || !sameValue(fields[key], goal[key]))
    void run(
      'save',
      async () => {
        if (changed.length > 0) await save({ id: goal.id, patch: Object.fromEntries(changed.map((key) => [key, fields[key]])) })
      },
      { onSaved: saved, onError: () => changed.forEach((key) => unsure.current.add(key)) },
    )
  }

  const locked = busy !== null
  return (
    <Sheet
      title={creating ? 'Nova meta' : 'Editar meta'}
      open
      onClose={onClose}
      saveForm={creating ? undefined : formId}
      saveLabel={busy === 'save' ? 'Salvando...' : 'Salvar'}
      saveDisabled={locked}
    >
      <form
        id={formId}
        className="grid gap-3.5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="grid gap-2">
          <p className="m-0 text-footnote text-label-2">Camada</p>
          <SegmentedControl label="Camada" options={LAYERS} value={form.layer} disabled={locked} onChange={(layer) => change({ layer: layer as GoalLayer })} />
        </div>
        <div className="grid gap-2">
          <p className="m-0 text-footnote text-label-2">Tipo</p>
          <SegmentedControl label="Tipo" options={KINDS} value={form.kind} disabled={locked} onChange={(kind) => change({ kind: kind as Goal['kind'] })} />
        </div>
        <TextField label="Título" value={form.title} maxLength={TITLE_MAX} error={errors.title} disabled={locked} autoComplete="off" onChange={(title) => change({ title })} />
        {canSum ? <Switch label="Somar da agenda" checked={form.fromAgenda} disabled={locked} onChange={(fromAgenda) => change({ fromAgenda })} /> : null}
        {summing ? (
          <>
            <div className="grid gap-1">
              <QueryBoundary queries={[typesQuery]} skeleton={null}>
                {types.length === 0 ? (
                  <p className="m-0 text-subhead text-label-2">Você ainda não tem tipos de bloco. Crie o primeiro na Agenda.</p>
                ) : (
                  <ChipGroup
                    multiple
                    label="Tipos de bloco"
                    options={types.map((type) => ({ value: type.id, label: type.name }))}
                    value={form.typeIds}
                    disabled={locked}
                    onChange={(typeIds) => change({ typeIds })}
                  />
                )}
              </QueryBoundary>
              <FieldError text={errors.typeIds} />
            </div>
            <div className="grid gap-1">
              <SegmentedControl label="O que somar" options={MODES} value={form.mode ?? ''} disabled={locked} onChange={(mode) => change({ mode: mode as Goal['autoMode'] })} />
              <FieldError text={errors.mode} />
            </div>
          </>
        ) : null}
        {isNumber ? (
          <div className={summing ? 'grid' : 'grid grid-cols-2 items-start gap-3'}>
            <TextField
              label={summing ? 'Alvo' : 'Alvo (opcional)'}
              value={form.target}
              inputMode="decimal"
              maxLength={TARGET_MAX}
              error={errors.target}
              disabled={locked}
              autoComplete="off"
              onChange={(target) => change({ target })}
            />
            {summing ? null : (
              <TextField label="Unidade" value={form.unit} placeholder="Ex.: h" maxLength={UNIT_MAX} disabled={locked} autoComplete="off" onChange={(unit) => change({ unit })} />
            )}
          </div>
        ) : null}
        {creating ? <Button type="submit" size="lg" fullWidth loading={busy === 'save'} disabled={locked}>Criar meta</Button> : null}
      </form>
      {creating ? null : (
        <Button variant="destructive" fullWidth loading={busy === 'remove'} loadingLabel="Apagando..." disabled={locked} onClick={() => setConfirming(true)}>
          Apagar meta
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        title="Apagar esta meta?"
        text={`“${goal.title}” sai da lista e não volta.`}
        confirmLabel="Apagar meta"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          void run('remove', () => remove(goal.id))
        }}
      />
    </Sheet>
  )
}

function FieldError({ text }: { text?: string }) {
  return text ? <p role="alert" className="m-0 mt-1 text-footnote font-medium text-label">{text}</p> : null
}

import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import type { BaseBlockPatch } from '../../data/agenda'
import type { BlockType } from '../../data/records'
import type { BaseBlock } from '../../domain/agenda'
import type { Weekday } from '../../domain/dates'
import { weekdayTitle } from '../../domain/format'
import { newId } from '../../lib/id'
import { AgendaBlock } from '../../ui/AgendaBlock'
import { Button } from '../../ui/Button'
import { categoryOf } from '../../ui/categoryColors'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Skeleton } from '../../ui/Skeleton'
import { BlockSheet, type BlockDraft } from './BlockSheet'
import { RoutineChangedNotice } from './RoutineChangedNotice'
import { useRoutine } from './useRoutine'

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]

/** A folha aberta: um bloco que existe ou um novo, com o id já pronto para tentar de novo sem duplicar. */
type Editing = { original: BaseBlock } | { original: null; id: string; day: Weekday }

/** A rotina base (RotinaBase, RotinaMudou): os blocos que se repetem toda semana. */
export function BaseRoutineScreen() {
  const navigate = useNavigate()
  const { queries, types, base, saveBase, removeBase, redoWeeks, redoWeek } = useRoutine()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [changed, setChanged] = useState(false)
  const original = editing?.original ?? null

  async function submit({ day, ...fields }: BlockDraft) {
    if (!editing) return
    const next = { ...fields, weekday: day }
    if (editing.original) {
      // Compara com a lista de agora: a da abertura podia mostrar uma edição que depois falhou.
      const { id } = editing.original
      const patch = changedFields(base.find((block) => block.id === id) ?? editing.original, next)
      if (Object.keys(patch).length === 0) return
      await saveBase({ id, patch })
    } else {
      await saveBase({ create: { id: editing.id, ...next } })
    }
    setChanged(true)
  }

  async function remove(block: BaseBlock) {
    await removeBase(block.id)
    setChanged(true)
  }

  return (
    <>
      <ScreenHeader title="Rotina base" eyebrow="Agenda" onBack={() => void navigate('/agenda')} />
      <QueryBoundary queries={queries} skeleton={<Skeleton variant="agenda" />}>
        {changed ? <RoutineChangedNotice weeks={redoWeeks} onRedo={redoWeek} /> : null}
        <p className="m-0 text-subhead text-label-2">O modelo da semana. Ele se repete sozinho.</p>
        <Button variant="secondary" fullWidth onClick={() => void navigate('/agenda/tipos')}>Tipos de bloco</Button>
        {WEEKDAYS.map((weekday) => (
          <DaySection
            key={weekday}
            weekday={weekday}
            blocks={base.filter((block) => block.weekday === weekday)}
            types={types}
            onAdd={() => setEditing({ original: null, id: newId(), day: weekday })}
            onOpen={(block) => setEditing({ original: block })}
          />
        ))}
      </QueryBoundary>
      <BlockSheet
        open={editing !== null}
        title={original ? 'Editar bloco' : 'Novo bloco'}
        initial={editing && draftOf(editing)}
        onSubmit={submit}
        onRemove={original ? () => remove(original) : undefined}
        removeLabel="Remover da rotina"
        onClose={() => setEditing(null)}
      />
    </>
  )
}

function draftOf(editing: Editing): BlockDraft {
  if (!editing.original) return { typeId: '', detail: null, day: editing.day, start: '08:00', end: '09:00' }
  const { typeId, detail, weekday, start, end } = editing.original
  return { typeId, detail, day: weekday, start, end }
}

function changedFields(before: BaseBlock, after: Omit<BaseBlock, 'id'>): BaseBlockPatch {
  const patch: BaseBlockPatch = {}
  if (after.weekday !== before.weekday) patch.weekday = after.weekday
  if (after.start !== before.start) patch.start = after.start
  if (after.end !== before.end) patch.end = after.end
  if (after.typeId !== before.typeId) patch.typeId = after.typeId
  if (after.detail !== before.detail) patch.detail = after.detail
  return patch
}

interface DaySectionProps {
  weekday: Weekday
  blocks: BaseBlock[]
  types: BlockType[]
  onAdd: () => void
  onOpen: (block: BaseBlock) => void
}

function DaySection({ weekday, blocks, types, onAdd, onOpen }: DaySectionProps) {
  const titleId = useId()
  const title = weekdayTitle(weekday)
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="mx-0.5 mt-2 -mb-1.5 flex items-center justify-between gap-3">
        <h2 id={titleId} className="m-0 text-body font-bold">{title}</h2>
        <button type="button" className="lm-textbtn lm-textbtn--strong text-subhead" aria-label={`Adicionar bloco: ${title}`} onClick={onAdd}>
          Adicionar
        </button>
      </div>
      {blocks.length === 0 ? <p className="m-0 px-0.5 py-1 text-subhead text-label-3">Dia livre.</p> : null}
      {blocks.map((block) => {
        const type = types.find((t) => t.id === block.typeId)
        return (
          <AgendaBlock
            key={block.id}
            start={block.start}
            end={block.end}
            type={type?.name ?? 'Bloco'}
            detail={block.detail}
            category={categoryOf(type?.color ?? '')}
            onOpen={() => onOpen(block)}
          />
        )
      })}
    </section>
  )
}

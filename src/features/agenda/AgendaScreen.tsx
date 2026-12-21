import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useNow, useToday } from '../../app/useToday'
import type { WeekBlockPatch } from '../../data/agenda'
import type { WeekBlock } from '../../domain/agenda'
import { addDays, dayOfWeek, weekDays, weekStart, type CalendarDate } from '../../domain/dates'
import { shortDay, shortWeekday, weekRange } from '../../domain/format'
import { newId } from '../../lib/id'
import { Button } from '../../ui/Button'
import { cx } from '../../ui/classes'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { PeriodNav } from '../../ui/PeriodNav'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Skeleton } from '../../ui/Skeleton'
import { WeekStrip } from '../../ui/WeekStrip'
import { WeekGoalsSummary } from '../goals/WeekGoalsSummary'
import { WeekTasks } from '../tasks/WeekTasks'
import { BlockSheet, type BlockDraft } from './BlockSheet'
import { DurationSheet } from './DurationSheet'
import { EmptyWeekNotice } from './EmptyWeekNotice'
import { useWeek } from './useWeek'
import { WeekBlocks, type WeekBlocksProps } from './WeekBlocks'

/** A aba Agenda: uma semana de cada vez (Agenda, AgendaPassada, AgendaVazia). */
export function AgendaScreen() {
  const navigate = useNavigate()
  const current = weekStart(useToday())
  /** `null` acompanha a semana atual, inclusive quando ela vira. */
  const [chosen, setChosen] = useState<CalendarDate | null>(null)
  const start = chosen ?? current

  function go(days: number) {
    const next = addDays(start, days)
    setChosen(next === current ? null : next)
  }

  return (
    <>
      <ScreenHeader title="Agenda" action={{ icon: 'repetir', label: 'Rotina base e tipos', onClick: () => void navigate('/agenda/rotina') }} />
      <PeriodNav label={weekRange(start)} prevLabel="Semana anterior" nextLabel="Próxima semana" onPrev={() => go(-7)} onNext={() => go(7)} />
      {/* key: uma folha aberta é de um bloco daquela semana, e não passa para outra */}
      <WeekView key={start} start={start} />
    </>
  )
}

/** A folha aberta: um bloco que existe ou um novo, com o id já pronto para tentar de novo sem duplicar. */
type Editing = { original: WeekBlock } | { original: null; id: string; date: CalendarDate }

function WeekView({ start }: { start: CalendarDate }) {
  const navigate = useNavigate()
  const today = useToday()
  const now = useNow()
  const week = useWeek(start, { withPrevious: true })
  const { blocks, editable } = week
  const days = weekDays(start)
  const [picked, setPicked] = useState<CalendarDate | null>(null)
  const selected = picked ?? (days.includes(today) ? today : start)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [adjusting, setAdjusting] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  // Um bloco foi feito com a pergunta aberta: a troca já não vale.
  if (confirming && !week.canRepeat) setConfirming(false)

  const original = editing?.original ?? null
  // Desmarcado ou apagado em outro aparelho: a folha da duração fecha.
  const adjusted = blocks.find((block) => block.id === adjusting && block.done) ?? null
  /** Só se marca na semana atual, em qualquer dia dela. */
  const markable = start === weekStart(today)
  const inviting = editable && week.noRoutine && blocks.length === 0

  function pick(date: CalendarDate) {
    setPicked(date)
    document.getElementById(sectionId(date))?.scrollIntoView?.({ block: 'start' })
  }

  async function submit({ day, ...fields }: BlockDraft) {
    if (!editing) return
    const next = { ...fields, date: days[day - 1] }
    if (editing.original) {
      // Compara com a semana de agora: a da abertura podia mostrar uma edição que depois falhou.
      const { id } = editing.original
      const patch = changedFields(blocks.find((block) => block.id === id) ?? editing.original, next)
      if (Object.keys(patch).length > 0) await week.save({ id, patch })
    } else {
      await week.save({ create: { id: editing.id, ...next, done: false, actualMinutes: null, origin: 'adhoc' } })
    }
  }

  return (
    <QueryBoundary queries={week.queries} skeleton={<Skeleton variant="agenda" />}>
      {inviting ? (
        <EmptyState
          icon="agenda"
          text="Monte sua rotina base: a semana se repete sozinha."
          actionLabel="Montar rotina base"
          onAction={() => void navigate('/agenda/rotina')}
        />
      ) : (
        <WeekStrip
          days={days.map((date) => ({ date, weekday: shortWeekday(dayOfWeek(date)), day: Number(date.slice(8)) }))}
          value={selected}
          today={today}
          onChange={pick}
        />
      )}
      {editable ? (
        <Button variant="secondary" fullWidth onClick={() => setEditing({ original: null, id: newId(), date: selected })}>Adicionar bloco</Button>
      ) : (
        <p className="m-0 text-center text-footnote text-label-2">Semana encerrada. Só para leitura.</p>
      )}
      {week.empty ? <EmptyWeekNotice onRefill={week.refill} /> : null}
      {inviting || week.empty
        ? null
        : days.map((date) => (
            <DaySection
              key={date}
              date={date}
              blocks={blocks.filter((block) => block.date === date)}
              types={week.types}
              today={today}
              now={now}
              onToggle={markable ? week.toggle : undefined}
              onAdjust={markable ? (block) => setAdjusting(block.id) : undefined}
              onOpen={editable ? (block) => setEditing({ original: block }) : undefined}
            />
          ))}
      {editable ? <WeekGoalsSummary weekStart={start} place="agenda" /> : null}
      {editable ? <WeekTasks weekStart={start} /> : null}
      {week.canRepeat ? <Button variant="secondary" fullWidth onClick={() => setConfirming(true)}>Repetir semana passada</Button> : null}

      <BlockSheet
        open={editing !== null}
        title={original ? 'Editar bloco' : 'Novo bloco'}
        initial={editing && draftOf(editing)}
        onSubmit={submit}
        onRemove={original ? () => week.remove(original.id) : undefined}
        removeLabel="Remover desta semana"
        onClose={() => setEditing(null)}
      />
      <DurationSheet
        block={adjusted}
        type={week.types.find((type) => type.id === adjusted?.typeId)?.name ?? 'Bloco'}
        onSave={(minutes) => adjusted && week.setMinutes(adjusted, minutes)}
        onUnmark={() => adjusted && week.toggle(adjusted)}
        onClose={() => setAdjusting(null)}
      />
      <ConfirmDialog
        open={confirming}
        tone="neutral"
        title="Repetir semana passada?"
        text={`Os blocos de ${weekRange(start)} dão lugar aos da semana anterior. Não dá para desfazer.`}
        confirmLabel="Repetir semana"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          week.repeatPrevious()
        }}
      />
    </QueryBoundary>
  )
}

function draftOf(editing: Editing): BlockDraft {
  if (!editing.original) return { typeId: '', detail: null, day: dayOfWeek(editing.date), start: '08:00', end: '09:00' }
  const { typeId, detail, date, start, end } = editing.original
  return { typeId, detail, day: dayOfWeek(date), start, end }
}

function changedFields(before: WeekBlock, after: Pick<WeekBlock, 'date' | 'start' | 'end' | 'typeId' | 'detail'>): WeekBlockPatch {
  const patch: WeekBlockPatch = {}
  if (after.date !== before.date) patch.date = after.date
  if (after.start !== before.start) patch.start = after.start
  if (after.end !== before.end) patch.end = after.end
  if (after.typeId !== before.typeId) patch.typeId = after.typeId
  if (after.detail !== before.detail) patch.detail = after.detail
  return patch
}

const sectionId = (date: CalendarDate) => `dia-${date}`

function DaySection({ date, ...props }: WeekBlocksProps & { date: CalendarDate }) {
  const titleId = useId()
  const isToday = date === props.today
  return (
    <section id={sectionId(date)} aria-labelledby={titleId} className="flex scroll-mt-14 flex-col gap-3">
      <div className="mx-0.5 mt-3.5 -mb-0.5 flex items-center gap-2">
        <h2 id={titleId} className={cx('m-0 text-body font-bold', isToday && 'text-accent-text')}>{shortDay(date)}</h2>
        {isToday ? <span className="text-caption font-semibold text-accent-text">Hoje</span> : null}
      </div>
      {props.blocks.length === 0 ? <p className="m-0 px-0.5 text-subhead text-label-3">Dia livre.</p> : null}
      <WeekBlocks {...props} />
    </section>
  )
}

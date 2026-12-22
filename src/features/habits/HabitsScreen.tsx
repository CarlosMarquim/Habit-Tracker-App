import { useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import type { HabitRecord } from '../../data/records'
import { dayAndMonth, dayTitle } from '../../domain/format'
import { isDone, monthTally } from '../../domain/habits'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { HabitRow } from '../../ui/HabitRow'
import { Icon, type IconName } from '../../ui/Icon'
import { ListGroup } from '../../ui/ListGroup'
import { ListRow } from '../../ui/ListRow'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Skeleton } from '../../ui/Skeleton'
import { HabitOrder } from './HabitOrder'
import { HabitSheet } from './HabitSheet'
import { MonthView } from './MonthView'
import { HABIT_SUGGESTIONS, useHabitActions } from './useHabitActions'
import { useHabits, useToggleHabit } from './useHabits'
import { NeedsInternet } from '../offline/NeedsInternet'

const ROUND_BUTTON =
  'grid size-11 flex-none cursor-pointer place-items-center rounded-full text-label-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring'

/** `null`: nada aberto; `'novo'`: folha de criar; um id: folha de editar aquele hábito. */
type Editing = string | 'novo' | null

type View = 'lista' | 'mes'
const VIEWS = [{ value: 'lista', label: 'Lista' }, { value: 'mes', label: 'Mês' }]

export function HabitsScreen() {
  const today = useToday()
  const { queries, habits, active } = useHabits()
  const [editing, setEditing] = useState<Editing>(null)
  const [ordering, setOrdering] = useState(false)
  const [view, setView] = useState<View>('lista')
  const ready = queries[0].data !== undefined // sem a lista carregada, criar um hábito erraria a ordem

  if (ordering) return <HabitOrder habits={active} onDone={() => setOrdering(false)} />

  const editedHabit = editing === null || editing === 'novo' ? null : (habits.find((habit) => habit.id === editing) ?? null)
  return (
    <>
      <ScreenHeader
        eyebrow={dayTitle(today)}
        title="Hábitos"
        action={ready ? { icon: 'mais', label: 'Criar hábito', onClick: () => setEditing('novo') } : undefined}
      />
      <NeedsInternet text="Para editar os hábitos, conecte-se à internet." />
      <QueryBoundary queries={queries} skeleton={<Skeleton variant="habitos" />}>
        <HabitsContent view={view} onView={setView} onCreate={() => setEditing('novo')} onEdit={(habit) => setEditing(habit.id)} onOrder={() => setOrdering(true)} />
      </QueryBoundary>
      <HabitSheet open={editing === 'novo' || editedHabit !== null} habit={editedHabit} onClose={() => setEditing(null)} />
    </>
  )
}

interface HabitsContentProps {
  view: View
  onView: (view: View) => void
  onCreate: () => void
  onEdit: (habit: HabitRecord) => void
  onOrder: () => void
}

function HabitsContent({ view, onView, onCreate, onEdit, onOrder }: HabitsContentProps) {
  const today = useToday()
  const { habits, active, archived, done } = useHabits()
  const toggle = useToggleHabit()
  const { create, unarchive } = useHabitActions()

  if (habits.length === 0) return <Suggestions onAdd={(suggestion) => void create([suggestion])} onCreate={onCreate} />

  const selector = <SegmentedControl label="Ver hábitos" options={VIEWS} value={view} onChange={(value) => onView(value as View)} />
  if (view === 'mes') {
    return (
      <>
        {selector}
        <MonthView />
      </>
    )
  }

  return (
    <>
      {selector}
      {active.length === 0 ? (
        <EmptyState icon="habitos" text="Nenhum hábito ativo." actionLabel="Criar hábito" onAction={onCreate} />
      ) : (
        <>
          <div className="mx-1 -mb-1.5 flex items-center justify-between gap-2">
            <p className="m-0 text-footnote text-label-2">{`${active.length} ${active.length === 1 ? 'ativo' : 'ativos'}`}</p>
            {active.length > 1 ? (
              <button type="button" className="lm-textbtn lm-textbtn--strong" onClick={onOrder}>
                Editar ordem
              </button>
            ) : null}
          </div>
          {active.map((habit) => {
            const marked = isDone(done, habit.id, today)
            const month = monthTally(habit, done, today)
            return (
              <div key={habit.id} className="flex items-center gap-1">
                <HabitRow
                  className="min-w-0 flex-1"
                  name={habit.name}
                  icon={habit.icon as IconName}
                  meta={habit.targetText ?? undefined}
                  month={month.counted > 0 ? month : undefined}
                  state={marked ? 'feito' : 'pendente'}
                  onToggle={() => toggle(habit, today, !marked)}
                />
                <button type="button" className={ROUND_BUTTON} aria-label={`Editar ${habit.name}`} onClick={() => onEdit(habit)}>
                  <Icon name="seta" size={18} />
                </button>
              </div>
            )
          })}
        </>
      )}
      {archived.length > 0 ? <Archived habits={archived} onUnarchive={unarchive} /> : null}
    </>
  )
}

function Suggestions({ onAdd, onCreate }: { onAdd: (suggestion: (typeof HABIT_SUGGESTIONS)[number]) => void; onCreate: () => void }) {
  return (
    <>
      <p className="m-0 text-body text-label-2">Escolha o primeiro hábito. Toque para adicionar.</p>
      <div className="flex flex-col gap-2">
        {HABIT_SUGGESTIONS.map((suggestion) => (
          <ListRow
            key={suggestion.name}
            title={suggestion.name}
            subtitle={suggestion.targetText ?? undefined}
            icon={suggestion.icon}
            trailing={
              <button
                type="button"
                className={`${ROUND_BUTTON} bg-fill text-accent-text`}
                aria-label={`Adicionar ${suggestion.name}`}
                onClick={() => onAdd(suggestion)}
              >
                <Icon name="mais" size={20} />
              </button>
            }
          />
        ))}
      </div>
      <Button variant="secondary" fullWidth onClick={onCreate}>Criar outro</Button>
    </>
  )
}

function Archived({ habits, onUnarchive }: { habits: HabitRecord[]; onUnarchive: (habit: HabitRecord) => void }) {
  return (
    <ListGroup title={`Arquivados · ${habits.length}`} collapsible defaultOpen={false} footer="Quem você desarquiva volta a marcar a partir de hoje.">
      {habits.map((habit) => {
        const pausedOn = habit.periods[habit.periods.length - 1]?.end
        return (
          <ListRow
            key={habit.id}
            title={habit.name}
            subtitle={pausedOn ? `Pausado em ${dayAndMonth(pausedOn)}` : 'Pausado'}
            icon={habit.icon as IconName}
            trailing={
              <Button variant="ghost" size="sm" onClick={() => onUnarchive(habit)}>
                <span aria-hidden="true">Desarquivar</span>
                <span className="sr-only">{`Desarquivar ${habit.name}`}</span>
              </Button>
            }
          />
        )
      })}
    </ListGroup>
  )
}

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useLayoutEffect, useRef, useState } from 'react'
import type { HabitRecord } from '../../data/records'
import { Button } from '../../ui/Button'
import { Icon, type IconName } from '../../ui/Icon'
import { ListRow } from '../../ui/ListRow'
import { useHabitActions } from './useHabitActions'
import { NeedsInternet } from '../offline/NeedsInternet'

export interface HabitOrderProps {
  /** Os hábitos ativos, na ordem de agora. */
  habits: HabitRecord[]
  onDone: () => void
}

const MOVE_BUTTON =
  'grid size-11 place-items-center rounded-tile text-label-2 enabled:cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring'

/** Textos do leitor de tela em português (o dnd-kit traz só em inglês). */
function announcements(name: (id: string) => string): Announcements {
  return {
    onDragStart: ({ active }) => `Pegou ${name(String(active.id))}.`,
    onDragOver: ({ active, over }) => (over ? `${name(String(active.id))} passou por cima de ${name(String(over.id))}.` : ''),
    onDragEnd: ({ active, over }) => (over ? `${name(String(active.id))} foi solto na posição de ${name(String(over.id))}.` : `${name(String(active.id))} foi solto.`),
    onDragCancel: ({ active }) => `${name(String(active.id))} voltou para onde estava.`,
  }
}

/** Editar ordem: arrastar pela alça (toque ou teclado) ou Subir e Descer em cada linha. Só grava em Concluir. */
export function HabitOrder({ habits, onDone }: HabitOrderProps) {
  const { reorder } = useHabitActions()
  const initial = habits.map((habit) => habit.id)
  const [ids, setIds] = useState(initial)
  const [message, setMessage] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  // O botão que a pessoa usou: depois de mover, o foco volta para ele (ou para o oposto, se agora está desativado).
  const refocus = useRef<{ id: string; step: -1 | 1 } | null>(null)
  const byId = new Map(habits.map((habit) => [habit.id, habit]))
  const listed = ids.flatMap((id) => byId.get(id) ?? [])

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function move(from: number, to: number) {
    if (to < 0 || to >= ids.length) return
    setIds(arrayMove(ids, from, to))
  }

  function moveByButton(id: string, step: -1 | 1) {
    const from = ids.indexOf(id)
    const to = from + step
    if (to < 0 || to >= ids.length) return
    refocus.current = { id, step }
    setMessage(`${byId.get(id)?.name ?? ''}: posição ${to + 1} de ${ids.length}`)
    move(from, to)
  }

  useLayoutEffect(() => {
    const target = refocus.current
    if (!target) return
    refocus.current = null
    const button = (step: -1 | 1) => listRef.current?.querySelector<HTMLButtonElement>(`[data-habit="${target.id}"][data-step="${step}"]`)
    const same = button(target.step)
    ;(same && !same.disabled ? same : button(target.step === -1 ? 1 : -1))?.focus()
  }, [ids])

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  function finish() {
    if (ids.some((id, i) => id !== initial[i])) reorder(ids)
    onDone()
  }

  return (
    <>
      <header className="lm-root lm-head">
        <div className="lm-head__text">
          <h1>Editar ordem</h1>
        </div>
        <Button size="sm" onClick={finish}>Concluir</Button>
      </header>
      <NeedsInternet text="Para editar os hábitos, conecte-se à internet." />
      <p className="m-0 text-subhead text-label-2">Arraste pela alça. A mesma ordem vale na Hoje e na grade do mês.</p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{
          announcements: announcements((id) => byId.get(id)?.name ?? ''),
          screenReaderInstructions: { draggable: 'Para mudar a ordem, aperte Espaço, use as setas e aperte Espaço de novo para soltar.' },
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul ref={listRef} className="m-0 mt-1.5 flex list-none flex-col gap-2 p-0">
            {listed.map((habit, i) => (
              <OrderRow key={habit.id} habit={habit} first={i === 0} last={i === listed.length - 1} onMove={(step) => moveByButton(habit.id, step)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <p role="status" aria-live="polite" className="sr-only">{message}</p>
    </>
  )
}

interface OrderRowProps {
  habit: HabitRecord
  first: boolean
  last: boolean
  onMove: (step: -1 | 1) => void
}

function OrderRow({ habit, first, last, onMove }: OrderRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="relative">
      <ListRow
        title={habit.name}
        subtitle={habit.targetText ?? undefined}
        icon={habit.icon as IconName}
        dragging={isDragging}
        dragHandle
        // O nome da alça vem depois dos atributos do dnd-kit: o teclado dela é o do dnd-kit (Espaço pega e solta).
        handleProps={{ ...attributes, ...listeners, 'aria-label': `Arrastar ${habit.name}` }}
        trailing={
          <>
            <button type="button" className={MOVE_BUTTON} data-habit={habit.id} data-step={-1} aria-label={`Subir ${habit.name}`} disabled={first} onClick={() => onMove(-1)}>
              <span className="grid rotate-180"><Icon name="baixo" size={20} /></span>
            </button>
            <button type="button" className={MOVE_BUTTON} data-habit={habit.id} data-step={1} aria-label={`Descer ${habit.name}`} disabled={last} onClick={() => onMove(1)}>
              <Icon name="baixo" size={20} />
            </button>
          </>
        }
      />
    </li>
  )
}

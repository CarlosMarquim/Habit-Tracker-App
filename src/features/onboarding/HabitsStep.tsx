import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { habitsQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { newId } from '../../lib/id'
import { Button } from '../../ui/Button'
import { cx } from '../../ui/classes'
import { Icon } from '../../ui/Icon'
import { ListRow } from '../../ui/ListRow'
import { HabitSheet } from '../habits/HabitSheet'
import { HABIT_SUGGESTIONS, useHabitActions, type HabitSuggestion } from '../habits/useHabitActions'
import { StepHeader } from './StepHeader'

/** O id já nasce com a opção: gravar de novo depois de uma resposta perdida não cria o hábito outra vez. */
interface Choice extends HabitSuggestion {
  id: string
  chosen: boolean
}

/** Passo 1: escolher os primeiros hábitos, gravados todos juntos em "Continuar". */
export function HabitsStep({ onDone }: { onDone: () => void }) {
  const { create, remove } = useHabitActions()
  const stored = useQuery(habitsQuery(supabase)).data ?? []
  const [choices, setChoices] = useState<Choice[]>(() => HABIT_SUGGESTIONS.map((item) => ({ ...item, id: newId(), chosen: false })))
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  // `saving` só muda no próximo desenho; a trava vale já no mesmo toque.
  const busy = useRef(false)
  const chosen = choices.filter((choice) => choice.chosen)

  async function submit() {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    // Se a tentativa anterior chegou ao banco e a pessoa mudou de ideia, o que ela tirou sai de lá também.
    for (const habit of stored) {
      if (choices.some((choice) => choice.id === habit.id && !choice.chosen)) remove(habit)
    }
    const saved = await create(chosen)
    busy.current = false
    setSaving(false)
    if (saved) onDone() // se falhou, as escolhas ficam e o aviso já apareceu
  }

  return (
    <>
      <StepHeader step={1} title="Seus primeiros hábitos" text="Toque para adicionar. Comece com poucos." />
      <div className="flex flex-col gap-2">
        {choices.map((choice) => (
          <ListRow
            key={choice.id}
            title={choice.name}
            subtitle={choice.targetText ?? undefined}
            icon={choice.icon}
            trailing={
              <button
                type="button"
                className={cx(
                  'grid size-11 flex-none cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-default',
                  choice.chosen ? 'bg-accent text-on-accent' : 'bg-fill text-accent-text',
                )}
                aria-label={`Adicionar ${choice.name}`}
                aria-pressed={choice.chosen}
                disabled={saving}
                onClick={() => setChoices((list) => list.map((c) => (c.id === choice.id ? { ...c, chosen: !c.chosen } : c)))}
              >
                <Icon name={choice.chosen ? 'check' : 'mais'} size={20} />
              </button>
            }
          />
        ))}
      </div>
      <Button variant="secondary" fullWidth disabled={saving} onClick={() => setCreating(true)}>Criar outro</Button>
      <Button size="lg" fullWidth loading={saving} disabled={chosen.length === 0} onClick={() => void submit()}>Continuar</Button>
      <HabitSheet
        open={creating}
        habit={null}
        onCreate={async (item) => {
          setChoices((list) => [...list, { ...item, id: newId(), chosen: true }])
          return true
        }}
        onClose={() => setCreating(false)}
      />
    </>
  )
}

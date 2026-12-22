import { useRef, useState } from 'react'
import { newId } from '../../lib/id'
import type { Choices } from './useChoices'
import { Button } from '../../ui/Button'
import { cx } from '../../ui/classes'
import { Icon } from '../../ui/Icon'
import { ListRow } from '../../ui/ListRow'
import { HabitSheet } from '../habits/HabitSheet'
import { useHabitActions } from '../habits/useHabitActions'
import { StepHeader } from './StepHeader'
import { NeedsInternet } from '../offline/NeedsInternet'

/** Passo 1: escolher os primeiros hábitos, gravados todos juntos em "Continuar". */
export function HabitsStep({ choices: { choices, setChoices, sent }, onDone }: { choices: Choices; onDone: () => void }) {
  const { create, remove } = useHabitActions()
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  // `saving` só muda no próximo desenho; a trava vale já no mesmo toque.
  const busy = useRef(false)
  const chosen = choices.filter((choice) => choice.chosen)

  async function submit() {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    // Uma tentativa anterior pode ter chegado ao banco sem resposta: o que a pessoa tirou sai de lá também.
    // O id continua em `sent`, porque apagar também pode falhar. Apagar o que já não existe não faz nada,
    // e se a pessoa escolher de novo, criar vem depois de apagar (mesmo escopo, em ordem).
    for (const choice of choices) {
      if (!choice.chosen && sent.current.has(choice.id)) remove(choice)
    }
    for (const choice of chosen) sent.current.add(choice.id)
    const saved = await create(chosen)
    busy.current = false
    setSaving(false)
    if (saved) onDone() // se falhou, as escolhas ficam e o aviso já apareceu
  }

  return (
    <>
      <StepHeader step={1} title="Seus primeiros hábitos" text="Toque para adicionar. Comece com poucos." />
      <NeedsInternet text="Para editar os hábitos, conecte-se à internet." />
      <div className="flex flex-col gap-2">
        {choices.map((choice) => (
          <ListRow
            key={choice.key}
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
                onClick={() => setChoices((list) => list.map((c) => (c.key === choice.key ? { ...c, chosen: !c.chosen } : c)))}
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
          setChoices((list) => [...list, { ...item, key: newId(), chosen: true, suggested: false }])
          return true
        }}
        onClose={() => setCreating(false)}
      />
    </>
  )
}

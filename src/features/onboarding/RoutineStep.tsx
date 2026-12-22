import { useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import type { Weekday } from '../../domain/dates'
import { weekdayTitle } from '../../domain/format'
import { newId } from '../../lib/id'
import { Button } from '../../ui/Button'
import { ListRow } from '../../ui/ListRow'
import { Skeleton } from '../../ui/Skeleton'
import { BlockSheet } from '../agenda/BlockSheet'
import { useRoutine } from '../agenda/useRoutine'
import { StepHeader } from './StepHeader'
import { NeedsInternet } from '../offline/NeedsInternet'

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]

/** Passo 2: a rotina base, opcional. Cada bloco é gravado pela própria folha; editar fica para a Agenda. */
export function RoutineStep({ onDone }: { onDone: () => void }) {
  const { queries, types, base, saveBase } = useRoutine()
  // O bloco novo já tem id: tentar de novo não duplica.
  const [adding, setAdding] = useState<{ id: string; day: Weekday } | null>(null)

  function summary(weekday: Weekday): string {
    const blocks = base.filter((block) => block.weekday === weekday)
    if (blocks.length === 0) return 'Nenhum bloco'
    return blocks.map((block) => `${block.start} ${types.find((type) => type.id === block.typeId)?.name ?? 'Bloco'}`).join(' · ')
  }

  return (
    <>
      <StepHeader step={2} title="Sua rotina base" text="Opcional. A semana se repete sozinha." />
      <NeedsInternet text="Para editar a rotina, conecte-se à internet." />
      <QueryBoundary queries={queries} skeleton={<Skeleton variant="lista" />}>
        {WEEKDAYS.map((weekday) => (
          <ListRow
            key={weekday}
            title={weekdayTitle(weekday)}
            subtitle={summary(weekday)}
            trailing={
              <button
                type="button"
                className="lm-textbtn lm-textbtn--strong text-subhead"
                aria-label={`Adicionar bloco: ${weekdayTitle(weekday)}`}
                onClick={() => setAdding({ id: newId(), day: weekday })}
              >
                Adicionar
              </button>
            }
          />
        ))}
        <Button size="lg" fullWidth disabled={base.length === 0} onClick={onDone}>Salvar rotina</Button>
      </QueryBoundary>
      {/* Fora da espera: dá para seguir mesmo se a rotina não carregar. */}
      {base.length === 0 ? <Button variant="ghost" fullWidth onClick={onDone}>Pular por agora</Button> : null}
      <BlockSheet
        open={adding !== null}
        title="Novo bloco"
        block={adding && { typeId: '', detail: null, day: adding.day, start: '08:00', end: '09:00' }}
        onCreate={async ({ day, ...fields }) => {
          if (adding) await saveBase({ create: { id: adding.id, ...fields, weekday: day } })
        }}
        onEdit={async () => {}} // aqui só se cria
        onClose={() => setAdding(null)}
      />
    </>
  )
}

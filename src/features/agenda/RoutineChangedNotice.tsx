import { useState } from 'react'
import type { CalendarDate } from '../../domain/dates'
import { weekRange } from '../../domain/format'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ConfirmDialog } from '../../ui/ConfirmDialog'

export interface RoutineChangedNoticeProps {
  weeks: CalendarDate[]
  onRedo: (weekStart: CalendarDate) => void
  onKeep: () => void
}

/** Aviso RotinaMudou: as semanas que têm cópia própria e ficaram com o plano antigo. Sem nenhuma, não aparece. */
export function RoutineChangedNotice({ weeks, onRedo, onKeep }: RoutineChangedNoticeProps) {
  const [confirming, setConfirming] = useState<CalendarDate | null>(null)
  // A semana saiu do aviso com a pergunta aberta: a pergunta já não vale, nem se a semana voltar.
  if (confirming !== null && !weeks.includes(confirming)) setConfirming(null)
  if (weeks.length === 0) return null
  return (
    <>
      <p role="status" className="m-0 rounded-card border border-separator bg-surface-2 p-4 text-body leading-6 font-semibold text-label">
        A rotina mudou. Estas semanas já planejadas mantêm o plano antigo:
      </p>
      {weeks.map((week) => (
        <Card key={week}>
          <div role="group" aria-label={weekRange(week)} className="flex flex-col gap-2.5">
            <p className="m-0 text-body font-semibold text-label">{weekRange(week)}</p>
            <Button variant="secondary" fullWidth onClick={() => setConfirming(week)}>Refazer a partir da nova rotina</Button>
          </div>
        </Card>
      ))}
      <p className="lm-sheet__note">Refazer descarta os ajustes daquela semana.</p>
      <Button variant="ghost" fullWidth onClick={onKeep}>Manter como estão</Button>
      <ConfirmDialog
        open={confirming !== null}
        tone="neutral"
        title="Refazer esta semana?"
        text={confirming === null ? '' : `A semana de ${weekRange(confirming)} volta a seguir a rotina base. Os ajustes dela somem e não dá para desfazer.`}
        confirmLabel="Refazer semana"
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) onRedo(confirming)
          setConfirming(null)
        }}
      />
    </>
  )
}

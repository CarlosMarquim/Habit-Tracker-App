import { useId, useState } from 'react'
import { formatNumber } from '../../domain/format'
import type { Goal } from '../../domain/goals'
import { Sheet } from '../../ui/Sheet'
import { Stepper } from '../../ui/Stepper'
import { useSheetWrite } from '../agenda/useSheetWrite'

export interface ProgressSheetProps {
  /** Uma meta de número, com progresso à mão. `null` deixa a folha fechada. */
  goal: Goal | null
  /** Só é chamado se o valor mudou. A promessa falha se o banco recusar. */
  onSave: (id: string, value: number) => Promise<void>
  onClose: () => void
}

/** Atualizar à mão o progresso de uma meta (MetaAjuste). */
export function ProgressSheet({ goal, ...props }: ProgressSheetProps) {
  return goal ? <OpenProgressSheet key={goal.id} goal={goal} {...props} /> : null
}

function OpenProgressSheet({ goal, onSave, onClose }: ProgressSheetProps & { goal: Goal }) {
  const formId = useId()
  const { busy, run } = useSheetWrite(onClose)
  /** `null` até a pessoa mexer: enquanto isso, vale o que está guardado, mesmo se mudar em outro aparelho. */
  const [touched, setTouched] = useState<number | null>(null)
  const value = touched ?? goal.manualProgress
  const unit = [goal.target === null ? null : `de ${formatNumber(goal.target)}`, goal.unit].filter(Boolean).join(' ')

  return (
    <Sheet
      title="Atualizar progresso"
      subtitle={goal.title}
      open
      onClose={onClose}
      saveForm={formId}
      saveLabel={busy ? 'Salvando...' : 'Salvar'}
      saveDisabled={busy !== null}
    >
      <form
        id={formId}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void run('save', async () => {
            if (value !== goal.manualProgress) await onSave(goal.id, value)
          })
        }}
      >
        <Stepper
          label="Progresso"
          value={value}
          unit={unit || undefined}
          quickSteps={[1, 5, 10]}
          note="Toque no número para digitar."
          disabled={busy !== null}
          onChange={setTouched}
        />
      </form>
    </Sheet>
  )
}

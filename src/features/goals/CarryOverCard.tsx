import { useId } from 'react'
import type { GoalLayer } from '../../domain/goals'
import { Button } from '../../ui/Button'
import { useSheetWrite } from '../agenda/useSheetWrite'
import { useCarryOver } from './useGoalLinks'

const FROM: Record<GoalLayer, string> = { week: 'da semana passada', month: 'do mês passado', year: 'do ano passado' }

/** Oferece trazer as pendentes do período anterior (Metas). Sem nenhuma, ou fora do período atual, não aparece. */
export function CarryOverCard({ layer, period }: { layer: GoalLayer; period: string }) {
  const textId = useId()
  const { candidates, bring } = useCarryOver(layer, period)
  const { busy, run } = useSheetWrite(() => {}) // o cartão some sozinho quando não há mais o que trazer
  const count = candidates.length
  if (count === 0) return null
  return (
    <div role="group" aria-labelledby={textId} className="flex items-center gap-2.5 rounded-card bg-accent-soft py-2 pr-2 pl-4">
      <p id={textId} className="m-0 min-w-0 flex-1 text-subhead font-semibold text-label">
        {count === 1 ? 'Trazer a pendente' : `Trazer as ${count} pendentes`} {FROM[layer]}
      </p>
      <Button size="sm" loading={busy !== null} loadingLabel="Trazendo..." onClick={() => void run('save', bring)}>
        Trazer
      </Button>
    </div>
  )
}

import { useId } from 'react'
import type { GoalLayer } from '../../domain/goals'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { useSheetWrite } from '../agenda/useSheetWrite'
import { useCarryOver } from './useGoalLinks'

const FROM: Record<GoalLayer, string> = { week: 'da semana passada', month: 'do mês passado', year: 'do ano passado' }

/**
 * Oferece trazer as pendentes do período anterior (Metas). Sem nenhuma, ou fora do período atual, não
 * aparece. No lugar dele também se vê a falha ao ler o período anterior ou as metas-mãe.
 */
export function CarryOverCard({ layer, period }: { layer: GoalLayer; period: string }) {
  const textId = useId()
  const { candidates, failed, bring, dismiss } = useCarryOver(layer, period)
  const { busy, run } = useSheetWrite(() => {}) // o cartão some sozinho quando não há mais o que trazer
  if (failed.length > 0) {
    return (
      <div role="alert">
        <EmptyState icon="semrede" text="Não foi possível carregar." actionLabel="Tentar de novo" onAction={() => failed.forEach((query) => void query.refetch())} />
      </div>
    )
  }
  const count = candidates.length
  if (count === 0) return null
  return (
    <div role="group" aria-labelledby={textId} className="rounded-card bg-accent-soft pt-2 pr-2 pl-4">
      <div className="flex items-center gap-2.5">
        <p id={textId} className="m-0 min-w-0 flex-1 text-subhead font-semibold text-label">
          {count === 1 ? 'Trazer a pendente' : `Trazer as ${count} pendentes`} {FROM[layer]}
        </p>
        <Button size="sm" loading={busy !== null} loadingLabel="Trazendo..." onClick={() => void run('save', bring)}>
          Trazer
        </Button>
      </div>
      <button
        type="button"
        className="min-h-11 cursor-pointer rounded-tile border-0 bg-transparent p-0 pr-3 text-subhead text-label-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        disabled={busy !== null}
        onClick={dismiss}
      >
        Agora não
      </button>
    </div>
  )
}

import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useToday } from '../../app/useToday'
import { periodTitle } from '../../domain/format'
import { isAutomatic, periodKey, shiftPeriod, type Goal, type GoalLayer } from '../../domain/goals'
import { newId } from '../../lib/id'
import { EmptyState } from '../../ui/EmptyState'
import { PeriodNav } from '../../ui/PeriodNav'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Skeleton } from '../../ui/Skeleton'
import { CarryOverCard } from './CarryOverCard'
import { ChildGoals } from './ChildGoals'
import { GoalCard } from './GoalCard'
import { GoalSheet } from './GoalSheet'
import { LAYERS } from './layers'
import { ProgressSheet } from './ProgressSheet'
import { useParentOptions } from './useGoalLinks'
import { useGoals } from './useGoals'
import { NeedsInternet } from '../offline/NeedsInternet'

/** No endereço: `/metas?camada=mes`. Sem nada, abre a semana. */
const PARAM: Record<GoalLayer, string> = { week: 'semana', month: 'mes', year: 'ano' }

const EMPTY: Record<GoalLayer, string> = {
  week: 'Nenhuma meta nesta semana. Escolha o que precisa estar feito até domingo.',
  month: 'Nenhuma meta neste mês. Defina o que este mês precisa entregar.',
  year: 'Quem você vai ser quando sair da caverna? Escreva a primeira meta do ano.',
}

const hasManualProgress = (goal: Goal) => goal.kind === 'number' && !isAutomatic(goal)

const blankGoal = (layer: GoalLayer, period: string): Goal => ({
  id: newId(), layer, period, title: '', kind: 'check', target: null, unit: null,
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: [], autoMode: null,
})

/** A aba Metas: uma camada e um período de cada vez (Metas, MetasMes, MetasAno e as vazias). */
export function GoalsScreen() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const layer = LAYERS.find(({ value }) => PARAM[value] === params.get('camada'))?.value ?? 'week'
  /** O período escolhido em cada camada; sem escolha, acompanha o atual, inclusive quando ele vira. */
  const [chosen, setChosen] = useState<Partial<Record<GoalLayer, string>>>({})
  const period = chosen[layer] ?? periodKey(layer, today)

  function show(nextLayer: GoalLayer, nextPeriod?: string) {
    if (nextPeriod !== undefined) {
      setChosen((current) => ({ ...current, [nextLayer]: nextPeriod === periodKey(nextLayer, today) ? undefined : nextPeriod }))
    }
    if (nextLayer !== layer) setParams({ camada: PARAM[nextLayer] }, { replace: true })
  }

  const { queries, goals, view, toggle, save } = useGoals(layer, period)
  const parents = useParentOptions(layer, period)
  /** A meta da folha aberta, como estava ao abrir. */
  const [editing, setEditing] = useState<{ goal: Goal; creating: boolean } | null>(null)
  /** O mesmo para a folha de progresso: na virada da semana ela continua aberta, com a meta que já tinha. */
  const [adjusting, setAdjusting] = useState<Goal | null>(null)
  const adjusted = goals.find((goal) => goal.id === adjusting?.id) ?? adjusting
  // Em outro aparelho, a meta deixou de ter progresso à mão.
  if (adjusted && !hasManualProgress(adjusted)) setAdjusting(null)
  const create = () => setEditing({ goal: blankGoal(layer, period), creating: true })

  return (
    <>
      <ScreenHeader title="Metas" action={{ icon: 'mais', label: 'Criar meta', onClick: create }} />
      <NeedsInternet text="Para editar as metas, conecte-se à internet." />
      <SegmentedControl label="Camada das metas" options={LAYERS} value={layer} onChange={(value) => show(value as GoalLayer)} />
      <PeriodNav
        label={periodTitle(layer, period, today)}
        prevLabel="Período anterior"
        nextLabel="Próximo período"
        onPrev={() => show(layer, shiftPeriod(layer, period, -1))}
        onNext={() => show(layer, shiftPeriod(layer, period, 1))}
      />
      <CarryOverCard key={`${layer} ${period}`} layer={layer} period={period} />
      <QueryBoundary queries={queries} skeleton={<Skeleton variant="lista" />}>
        {goals.length === 0 ? (
          <EmptyState icon="metas" text={EMPTY[layer]} actionLabel="Criar meta" onAction={create} />
        ) : (
          <>
            {layer === 'year' ? <h2 className="mx-0.5 my-2 text-title-2 font-bold">Quem você vai ser quando sair da caverna</h2> : null}
            {goals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                view={view(goal)}
                parentTitle={parents.find((parent) => parent.id === goal.parentId)?.title}
                onToggle={() => toggle(goal)}
                onOpen={() => setEditing({ goal, creating: false })}
                onAdjust={hasManualProgress(goal) ? () => setAdjusting(goal) : undefined}
              >
                {layer === 'week' ? null : <ChildGoals goal={goal} />}
              </GoalCard>
            ))}
          </>
        )}
      </QueryBoundary>
      {/* Fora do QueryBoundary: uma releitura que falha não pode fechar a folha */}
      {editing ? (
        <GoalSheet
          key={editing.goal.id}
          goal={goals.find((goal) => goal.id === editing.goal.id) ?? editing.goal}
          creating={editing.creating}
          onSaved={show}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ProgressSheet
        goal={adjusted}
        onSave={(id, manualProgress) => save({ id, patch: { manualProgress } })}
        onClose={() => setAdjusting(null)}
      />
    </>
  )
}

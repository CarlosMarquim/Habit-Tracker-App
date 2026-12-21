import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { listGoals } from '../../data/goals'
import { baseBlocksQuery, childGoalsQuery, goalsQuery, storedWeekQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { blocksForWeek } from '../../domain/agenda'
import {
  canLinkTo,
  carryCandidates,
  carryOver,
  isAutomatic,
  isHalfSaved,
  parentPeriods,
  pendingGoals,
  periodDays,
  periodKey,
  periodsOverlap,
  shiftPeriod,
  weeklyAutoProgress,
  type AutoProgress,
  type Goal,
  type GoalLayer,
} from '../../domain/goals'
import { newId } from '../../lib/id'
import { goalView, type GoalView } from './goalView'
import { byTitle, useGoalActions } from './useGoals'

export interface ParentChoices {
  queries: UseQueryResult[]
  /** Dá para confiar que quem não está em `goals` não pode ser a meta-mãe. */
  loaded: boolean
  goals: Goal[]
}

/** As metas a que uma meta deste período pode se ligar: as do mês primeiro, depois as do ano. */
export function useParentChoices(layer: GoalLayer, period: string): ParentChoices {
  const queries = useQueries({ queries: parentPeriods(layer, period).map((parent) => goalsQuery(supabase, parent.layer, parent.period)) })
  return {
    queries,
    loaded: queries.every((query) => query.data !== undefined),
    goals: queries.flatMap((query) => [...(query.data ?? [])].sort(byTitle)),
  }
}

export function useParentOptions(layer: GoalLayer, period: string): Goal[] {
  return useParentChoices(layer, period).goals
}

/** A soma da agenda de metas de semanas diferentes. Lê cada semana uma vez só, e ler não cria a cópia dela. */
function useAutoProgress(goals: Goal[]): { queries: UseQueryResult[]; auto: ReadonlyMap<string, AutoProgress> } {
  const today = useToday()
  const automatic = goals.filter(isAutomatic)
  const weeks = [...new Set(automatic.map((goal) => goal.period))]
  const weekResults = useQueries({ queries: weeks.map((start) => storedWeekQuery(supabase, start)) })
  const baseResult = useQuery({ ...baseBlocksQuery(supabase), enabled: weeks.length > 0 })
  const blocks = new Map(weeks.map((start, i) => [start, blocksForWeek(start, baseResult.data ?? [], weekResults[i].data)]))
  return {
    queries: [...weekResults, baseResult],
    auto: new Map(automatic.map((goal) => [goal.id, weeklyAutoProgress(goal, blocks.get(goal.period) ?? [], today)])),
  }
}

const NO_NAMES: ReadonlyMap<string, string> = new Map()

export interface LinkedGoals {
  queries: UseQueryResult[]
  /** Por período e depois por título: uma meta trazida toda semana fica na ordem do tempo. */
  goals: Goal[]
  view(goal: Goal): GoalView
}

/** As metas ligadas a esta. Uma ligação que deixou de valer (a mãe trocou de camada ou de período) fica de fora. */
export function useLinkedGoals(parent: Goal): LinkedGoals {
  const today = useToday()
  const result = useQuery(childGoalsQuery(supabase, parent.id))
  const goals = (result.data ?? [])
    .filter((goal) => canLinkTo(goal.layer, parent.layer) && periodsOverlap(goal.layer, goal.period, parent.layer, parent.period))
    .map((goal) => ({ goal, from: periodDays(goal.layer, goal.period).from }))
    .sort((a, b) => a.from.localeCompare(b.from) || byTitle(a.goal, b.goal))
    .map(({ goal }) => goal)
  const { queries, auto } = useAutoProgress(goals)
  return {
    queries: [result, ...queries],
    goals,
    view: (goal) => goalView(goal, auto.get(goal.id) ?? null, NO_NAMES, periodDays(goal.layer, goal.period).to < today),
  }
}

export interface CarryOver {
  /** Vazio fora do período atual e enquanto não se sabe, com dados de agora, o que ficou pendente. */
  candidates: Goal[]
  /** Falha se alguma não veio; as que faltam continuam em `candidates`. */
  bring(): Promise<void>
}

/** As metas que o período anterior deixou pendentes e que ainda não estão neste. */
export function useCarryOver(layer: GoalLayer, period: string): CarryOver {
  const today = useToday()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { save } = useGoalActions()
  const offered = period === periodKey(layer, today)
  const previous = shiftPeriod(layer, period, -1)
  const pastResult = useQuery({ ...goalsQuery(supabase, layer, previous), enabled: offered })
  const currentResult = useQuery({ ...goalsQuery(supabase, layer, period), enabled: offered })
  const past = offered ? (pastResult.data ?? []) : []
  const { queries: autoQueries, auto } = useAutoProgress(past)
  const parents = useParentChoices(layer, period)

  // Na primeira vez, espera também a releitura de um dado velho: uma meta já concluída não pode piscar como
  // pendente. Depois, uma releitura em segundo plano não esconde o cartão.
  const needed = [pastResult, currentResult, ...autoQueries].filter((query) => query.isEnabled)
  const loaded = offered && parents.loaded && needed.every((query) => query.data !== undefined)
  const key = `${layer} ${period}`
  const [readyFor, setReadyFor] = useState<string | null>(null)
  if (loaded && readyFor !== key && needed.every((query) => !query.isFetching || query.isFetchedAfterMount)) setReadyFor(key)

  const autoDone = new Map([...auto].map(([id, progress]) => [id, progress.done]))
  const pending = loaded && readyFor === key ? pendingGoals([...past].sort(byTitle), layer, previous, autoDone) : []
  const candidates = carryCandidates(pending, currentResult.data ?? [])

  /** O id novo de cada meta trazida: tentar de novo usa o mesmo, porque a resposta pode ter se perdido. */
  const ids = useRef(new Map<string, string>())
  function idFor(goal: Goal, current: Goal[]): string {
    const half = current.find((g) => g.title === goal.title && isHalfSaved(g))
    const from = `${goal.id} ${period}`
    const used = ids.current.get(from)
    // Já chegou ao banco e depois mudou de título: é outra meta, não dá para gravar por cima.
    const free = used !== undefined && !current.some((g) => g.id === used)
    const id = half?.id ?? (free ? used : newId())
    ids.current.set(from, id)
    return id
  }

  async function bringMissing() {
    let current: Goal[]
    try {
      current = await listGoals(supabase, layer, period) // outro aparelho pode já ter trazido
    } catch (error) {
      toast.show({ message: 'Não deu para salvar. Tente de novo.', icon: 'fechar' })
      throw error
    }
    const missing = carryCandidates(candidates, current)
    if (missing.length === 0) return queryClient.invalidateQueries({ queryKey: ['goals', layer, period] })
    const results = await Promise.allSettled(
      missing.map((goal) => {
        const parent = parents.goals.find((g) => g.id === goal.parentId) ?? null
        return save({ create: carryOver(goal, period, idFor(goal, current), parent) })
      }),
    )
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) throw failed.reason // o aviso é de `save`
  }

  const running = useRef<Promise<void> | null>(null)
  return {
    candidates,
    bring() {
      running.current ??= bringMissing().finally(() => {
        running.current = null
      })
      return running.current
    },
  }
}

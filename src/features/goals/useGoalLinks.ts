import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { getStoredWeek } from '../../data/agenda'
import { listGoals } from '../../data/goals'
import { childGoalsQuery, goalsQuery, profileQuery, storedWeekQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import type { StoredWeek } from '../../domain/agenda'
import {
  autoProgressById,
  canBeChildOf,
  carryCandidates,
  carryOver,
  carryPlan,
  isAutomatic,
  parentPeriods,
  pendingGoals,
  periodDays,
  periodKey,
  shiftPeriod,
  type AutoProgress,
  type Goal,
  type GoalLayer,
} from '../../domain/goals'
import { goalView, type GoalView } from './goalView'
import { copyIdFor, knownCopies, markHandled, useIsHandled } from './handledGoals'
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

interface DoneInWeeks {
  /** A leitura da semana de cada meta automática. */
  weekOf: ReadonlyMap<string, UseQueryResult<StoredWeek | null>>
  /** Só as metas cuja semana já foi lida. */
  auto: ReadonlyMap<string, AutoProgress>
}

/**
 * O que a agenda já soma para metas de semanas diferentes. Lê cada semana uma vez só, e ler não cria a cópia
 * dela. Vale para o que foi feito, não para o planejado: semana sem cópia não tem bloco feito, então a rotina
 * base nem é lida.
 */
function useDoneInWeeks(goals: Goal[]): DoneInWeeks {
  const today = useToday()
  const automatic = goals.filter(isAutomatic)
  const weeks = [...new Set(automatic.map((goal) => goal.period))]
  const results = useQueries({ queries: weeks.map((start) => storedWeekQuery(supabase, start)) })
  const byWeek = new Map(weeks.map((start, i) => [start, results[i]]))
  const blocksOf = (start: string) => {
    const stored = byWeek.get(start)?.data
    return stored === undefined ? undefined : (stored?.blocks ?? [])
  }
  return {
    weekOf: new Map(automatic.map((goal) => [goal.id, byWeek.get(goal.period)!])),
    auto: autoProgressById(automatic, blocksOf, today),
  }
}

const NO_NAMES: ReadonlyMap<string, string> = new Map()

export interface LinkedGoal {
  goal: Goal
  /** `null` enquanto a semana que ela soma não foi lida. */
  view: GoalView | null
  /** A leitura dessa semana falhou: tenta de novo. */
  retry: (() => void) | null
}

/**
 * As metas ligadas a esta, por período e depois por título: uma meta trazida toda semana fica na ordem do
 * tempo. Uma ligação que não vale (de antes de o app desfazê-las) fica de fora.
 */
export function useLinkedGoals(parent: Goal): { query: UseQueryResult; linked: LinkedGoal[] } {
  const today = useToday()
  const query = useQuery(childGoalsQuery(supabase, parent.id))
  const goals = (query.data ?? [])
    .filter((goal) => canBeChildOf(goal, parent))
    .map((goal) => ({ goal, days: periodDays(goal.layer, goal.period) }))
    .sort((a, b) => a.days.from.localeCompare(b.days.from) || byTitle(a.goal, b.goal))
  const { weekOf, auto } = useDoneInWeeks(goals.map(({ goal }) => goal))
  return {
    query,
    linked: goals.map(({ goal, days }) => {
      const week = weekOf.get(goal.id)
      const known = !week || week.data !== undefined
      return {
        goal,
        view: known ? goalView(goal, auto.get(goal.id) ?? null, NO_NAMES, days.to < today) : null,
        retry: !known && week.isError ? () => void week.refetch() : null,
      }
    }),
  }
}

export interface CarryOver {
  /** Vazio fora do período atual e enquanto não se sabe, com dados de agora, o que ficou pendente. */
  candidates: Goal[]
  /** As leituras que falharam e que a tela ainda não mostra: sem elas não dá para oferecer nada. */
  failed: UseQueryResult[]
  /** Falha se alguma não veio; as que faltam continuam em `candidates`. */
  bring(): Promise<void>
  /** "Agora não": não oferece mais as de `candidates` neste aparelho. */
  dismiss(): void
}

/** As metas que o período anterior deixou pendentes e que ainda não estão neste. Montar um por período. */
export function useCarryOver(layer: GoalLayer, period: string): CarryOver {
  const today = useToday()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { save } = useGoalActions()
  const offered = period === periodKey(layer, today)
  const previous = shiftPeriod(layer, period, -1)
  const profileResult = useQuery(profileQuery(supabase))
  const userId = profileResult.data?.id
  const isHandled = useIsHandled(userId)
  const pastResult = useQuery({ ...goalsQuery(supabase, layer, previous), enabled: offered })
  const currentResult = useQuery({ ...goalsQuery(supabase, layer, period), enabled: offered })
  const past = offered ? (pastResult.data ?? []) : []
  const { weekOf, auto } = useDoneInWeeks(past)
  const parents = useParentChoices(layer, period)

  // Na primeira vez, espera também a releitura de um dado velho: uma meta já concluída não pode piscar como
  // pendente. Depois, uma releitura em segundo plano não esconde o cartão.
  const needed: UseQueryResult[] = [profileResult, pastResult, currentResult, ...new Set(weekOf.values())]
  const loaded = offered && parents.loaded && needed.every((query) => query.data !== undefined)
  const [ready, setReady] = useState(false)
  if (loaded && !ready && needed.every((query) => !query.isFetching || query.isFetchedAfterMount)) setReady(true)

  function stillPending(goals: Goal[], progress: ReadonlyMap<string, AutoProgress>): Goal[] {
    const done = new Map([...progress].map(([id, { done }]) => [id, done]))
    return pendingGoals([...goals].sort(byTitle), layer, previous, done).filter((goal) => !isHandled(goal.id))
  }
  const listed = loaded && ready ? carryCandidates(stillPending(past, auto), currentResult.data ?? [], knownCopies(past, period)) : []

  // Sem as metas do período aberto, a tela já mostra o erro. Se só a releitura falhou, o dado velho importa
  // quando ele ofereceria alguma coisa.
  const shownByScreen = currentResult.isError && currentResult.data === undefined
  const failed = shownByScreen
    ? []
    : [
        ...(offered ? needed : []).filter((query) => query.isError && (query.data === undefined || listed.length > 0)),
        ...parents.queries.filter((query) => query.isError && query.data === undefined),
      ]
  const candidates = failed.length > 0 ? [] : listed

  /** Relê os dois períodos antes de gravar: outro aparelho pode ter trazido, concluído ou mudado alguma. */
  async function readAgain() {
    try {
      const [goals, current, week] = await Promise.all([
        listGoals(supabase, layer, previous),
        listGoals(supabase, layer, period),
        layer === 'week' ? getStoredWeek(supabase, previous) : null,
      ])
      return { goals, current, progress: autoProgressById(goals, () => week?.blocks ?? [], today) }
    } catch (error) {
      toast.show({ message: 'Não deu para salvar. Tente de novo.', icon: 'fechar' })
      throw error
    }
  }

  async function bringListed(user: string) {
    const { goals, current, progress } = await readAgain()
    const pending = stillPending(goals, progress).filter((goal) => candidates.some(({ id }) => id === goal.id))
    const plan = carryPlan(pending, current, knownCopies(goals, period))
    const results = await Promise.allSettled(
      plan.map(async (item) => {
        const { goal } = item
        if (item.step === 'repair') await save({ id: item.copyId, patch: { linkedTypeIds: goal.linkedTypeIds } })
        if (item.step === 'create') {
          const parent = parents.goals.find((g) => g.id === goal.parentId) ?? null
          await save({ create: carryOver(goal, period, copyIdFor(goal.id, period), parent), carried: true })
        }
        markHandled(user, [goal.id])
      }),
    )
    if (plan.every(({ step }) => step === 'present')) void queryClient.invalidateQueries({ queryKey: ['goals'] }) // nada foi gravado
    const refused = results.find((result) => result.status === 'rejected')
    if (refused) throw refused.reason // o aviso é de `save`
  }

  const running = useRef<Promise<void> | null>(null)
  return {
    candidates,
    failed,
    async bring() {
      if (userId === undefined) return
      running.current ??= bringListed(userId).finally(() => {
        running.current = null
      })
      return running.current
    },
    dismiss() {
      if (userId !== undefined) markHandled(userId, candidates.map((goal) => goal.id))
    },
  }
}

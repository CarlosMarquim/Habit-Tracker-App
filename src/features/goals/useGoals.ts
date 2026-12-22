import { useQuery, useQueryClient, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { BlockTypeGoneError } from '../../data/agenda'
import { deleteGoal, GoalGoneError, ParentGoalGoneError, saveGoal, updateGoal, type GoalPatch } from '../../data/goals'
import { baseBlocksQuery, blockTypesQuery, goalsQuery, storedWeekQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { blocksForWeek } from '../../domain/agenda'
import { autoProgressById, canBeChildOf, periodDays, type AutoProgress, type Goal, type GoalLayer } from '../../domain/goals'
import type { Write } from '../agenda/useRoutine'
import { goalView, type GoalView } from './goalView'

/** Todas as gravações de meta usam o mesmo escopo: saem em ordem e se desfazem juntas. */
const SCOPE = 'goals'
const KEYS = [['goals'], ['childGoals']]

export const byTitle = (a: Goal, b: Goal) => a.title.localeCompare(b.title, 'pt-BR') || (a.id < b.id ? -1 : 1)

/** O banco recusou por um motivo que a pessoa entende: a mensagem do erro é o aviso. */
const explains = (error: unknown): error is Error =>
  error instanceof GoalGoneError || error instanceof ParentGoalGoneError || error instanceof BlockTypeGoneError

/** As listas de metas no cache: por período e por meta-mãe. */
const goalLists = (queryClient: QueryClient) => KEYS.flatMap((queryKey) => queryClient.getQueriesData<Goal[]>({ queryKey }))

/** Põe a meta nas listas do período e da meta-mãe dela e a tira das outras: editar pode trocar os três. */
function placeGoal(queryClient: QueryClient, goal: Goal) {
  for (const [key, list] of goalLists(queryClient)) {
    if (!list) continue
    const here = key[0] === 'goals' ? key[1] === goal.layer && key[2] === goal.period : key[1] === goal.parentId
    const others = list.filter((g) => g.id !== goal.id)
    if (here || others.length < list.length) queryClient.setQueryData(key, here ? [...others, goal] : others)
  }
}

function applyGoalWrite(queryClient: QueryClient, write: GoalWrite) {
  if ('create' in write) return placeGoal(queryClient, write.create)
  const { id, patch } = write
  const current = goalLists(queryClient)
    .flatMap(([, list]) => list ?? [])
    .find((goal) => goal.id === id)
  if (!current) return
  const goal = { ...current, ...patch }
  placeGoal(queryClient, goal)
  if (patch.layer === undefined && patch.period === undefined) return
  // Como `updateGoal`: quem não cabe mais embaixo dela fica sem meta-mãe.
  const children = goalLists(queryClient).flatMap(([, list]) => (list ?? []).filter((g) => g.parentId === id && !canBeChildOf(g, goal)))
  for (const child of children) placeGoal(queryClient, { ...child, parentId: null })
}

/** Como no banco: apagar a meta-mãe não apaga as ligadas, só solta. */
function applyGoalRemoval(queryClient: QueryClient, id: string) {
  for (const queryKey of KEYS) {
    queryClient.setQueriesData<Goal[]>({ queryKey }, (list) =>
      list?.filter((goal) => goal.id !== id).map((goal) => (goal.parentId === id ? { ...goal, parentId: null } : goal)),
    )
  }
}

/** Como `Write`; `carried` marca a cópia de uma meta trazida, que não passa por cima de uma que já existe. */
export type GoalWrite = Write<Goal, GoalPatch> | { create: Goal; carried: true }

export interface GoalActions {
  /** Criar leva a meta inteira; editar, só o que mudou. A promessa falha se o banco recusar. */
  save(write: GoalWrite): Promise<void>
  remove(id: string): Promise<void>
  /** Marca ou desmarca uma meta de concluir. */
  toggle(goal: Goal): void
}

export function useGoalActions(): GoalActions {
  const toast = useToast()
  const queryClient = useQueryClient()

  const write = useOptimistic<GoalWrite>({
    scope: SCOPE,
    mutate: (vars) => ('create' in vars ? saveGoal(supabase, vars.create, { carried: 'carried' in vars }) : updateGoal(supabase, vars.id, vars.patch)),
    apply: applyGoalWrite,
    keys: KEYS,
    explained: explains,
  })

  const erase = useOptimistic<string>({
    scope: SCOPE,
    mutate: (id) => deleteGoal(supabase, id),
    apply: applyGoalRemoval,
    keys: KEYS,
  })

  async function save(vars: GoalWrite) {
    try {
      await write.runAsync(vars)
    } catch (error) {
      if (explains(error)) toast.show({ message: error.message, icon: 'fechar' })
      if (error instanceof BlockTypeGoneError) void queryClient.invalidateQueries({ queryKey: ['blockTypes'] })
      throw error
    }
  }

  return {
    save,
    remove: erase.runAsync,
    toggle: (goal) => void save({ id: goal.id, patch: { done: !goal.done } }).catch(() => {}), // já avisado
  }
}

export interface Goals extends GoalActions {
  /** O que a tela precisa para aparecer. */
  queries: UseQueryResult[]
  goals: Goal[]
  /** Só as metas somadas da agenda, por id. */
  auto: ReadonlyMap<string, AutoProgress>
  view(goal: Goal): GoalView
}

/**
 * As metas de um período. As da semana somam os blocos da semana delas, lidos do mesmo cache da Agenda:
 * marcar um bloco muda a meta na hora. Só ler não cria a cópia da semana.
 */
export function useGoals(layer: GoalLayer, period: string): Goals {
  const today = useToday()
  const inWeek = layer === 'week'
  const goalsResult = useQuery(goalsQuery(supabase, layer, period))
  const weekResult = useQuery({ ...storedWeekQuery(supabase, period), enabled: inWeek })
  const baseResult = useQuery({ ...baseBlocksQuery(supabase), enabled: inWeek })
  const typesResult = useQuery({ ...blockTypesQuery(supabase), enabled: inWeek })

  const goals = [...(goalsResult.data ?? [])].sort(byTitle)
  const auto = autoProgressById(goals, (start) => blocksForWeek(start, baseResult.data ?? [], weekResult.data), today)
  const typeNames = new Map((typesResult.data ?? []).map((type) => [type.id, type.name]))
  const ended = periodDays(layer, period).to < today

  return {
    queries: [goalsResult, weekResult, baseResult, typesResult],
    goals,
    auto,
    view: (goal) => goalView(goal, auto.get(goal.id) ?? null, typeNames, ended),
    ...useGoalActions(),
  }
}

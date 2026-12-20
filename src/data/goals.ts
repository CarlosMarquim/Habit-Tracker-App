import type { SupabaseClient } from '@supabase/supabase-js'
import type { Goal, GoalLayer } from '../domain/goals'
import { goalFromRow, goalToRow } from './mappers'
import type { GoalRow } from './rows'

type GoalWithLinks = GoalRow & { goal_block_types: { type_id: string }[] }

const SELECT_WITH_LINKS = '*, goal_block_types(type_id)'

function fromRowWithLinks(row: GoalWithLinks): Goal {
  return goalFromRow(
    row,
    row.goal_block_types.map((l) => l.type_id),
  )
}

export async function listGoals(
  db: SupabaseClient,
  layer: GoalLayer,
  period: string,
): Promise<Goal[]> {
  const { data, error } = await db
    .from('goals')
    .select(SELECT_WITH_LINKS)
    .eq('layer', layer)
    .eq('period', period)
    .order('title', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return (data as GoalWithLinks[]).map(fromRowWithLinks)
}

export async function listChildGoals(db: SupabaseClient, parentId: string): Promise<Goal[]> {
  const { data, error } = await db
    .from('goals')
    .select(SELECT_WITH_LINKS)
    .eq('parent_id', parentId)
    .order('title', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return (data as GoalWithLinks[]).map(fromRowWithLinks)
}

/**
 * Grava a meta e depois as ligações com tipos de bloco, em dois passos: não é atômico.
 * Se falhar no meio, quem chama deve refazer a chamada inteira.
 */
export async function saveGoal(db: SupabaseClient, goal: Goal): Promise<void> {
  const { error } = await db.from('goals').upsert(goalToRow(goal))
  if (error) throw error
  const { error: linkError } = await db.rpc('set_goal_block_types', {
    p_goal_id: goal.id,
    p_type_ids: goal.linkedTypeIds,
  })
  if (linkError) throw linkError
}

export async function deleteGoal(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('goals').delete().eq('id', id)
  if (error) throw error
}

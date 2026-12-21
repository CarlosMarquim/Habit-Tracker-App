import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Goal, GoalLayer } from '../domain/goals'
import { BlockTypeGoneError } from './agenda'
import { goalFromRow, goalPatchToRow, goalToRow } from './mappers'
import type { GoalRow } from './rows'

type GoalWithLinks = GoalRow & { goal_block_types: { type_id: string }[] }

const SELECT_WITH_LINKS = '*, goal_block_types(type_id)'

export class GoalGoneError extends Error {
  constructor() {
    super('Esta meta foi apagada em outro aparelho.')
    this.name = 'GoalGoneError'
  }
}

export class ParentGoalGoneError extends Error {
  constructor() {
    super('A meta-mãe foi apagada em outro aparelho.')
    this.name = 'ParentGoalGoneError'
  }
}

/** Na tabela `goals`, a única chave estrangeira que o app preenche é a da meta-mãe. */
function goalWriteError(error: PostgrestError): Error {
  return error.code === '23503' ? new ParentGoalGoneError() : error
}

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

/** Troca os tipos ligados, numa transação só. */
async function setLinks(db: SupabaseClient, goalId: string, typeIds: string[]): Promise<void> {
  const { error } = await db.rpc('set_goal_block_types', { p_goal_id: goalId, p_type_ids: typeIds })
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
}

/**
 * Cria a meta e depois as ligações com tipos de bloco: não é atômico. Se as ligações falham, apaga a meta
 * para não sobrar uma pela metade. Se nem isso der, chamar de novo com o mesmo id conserta.
 */
export async function saveGoal(db: SupabaseClient, goal: Goal): Promise<void> {
  const { error } = await db.from('goals').upsert(goalToRow(goal))
  if (error) throw goalWriteError(error)
  try {
    await setLinks(db, goal.id, goal.linkedTypeIds)
  } catch (linkError) {
    await deleteGoal(db, goal.id).catch(() => {}) // o erro que importa é o das ligações
    throw linkError
  }
}

/** Os campos que mudam depois de a meta existir. */
export type GoalPatch = Partial<Omit<Goal, 'id'>>

/**
 * Grava só os campos que vieram, e as ligações só se vieram. Se a meta já foi apagada em outro aparelho,
 * falha com `GoalGoneError`, sem trazê-la de volta. São dois passos: se falhar no meio, refazer com o mesmo patch
 * termina certo. Soltar as ligações vem antes: se a pessoa desistir, o tipo não fica "em uso" por uma meta
 * que não o mostra.
 */
export async function updateGoal(db: SupabaseClient, id: string, patch: GoalPatch): Promise<void> {
  const links = patch.linkedTypeIds
  if (links?.length === 0) await setLinks(db, id, links)
  const row = goalPatchToRow(patch)
  const goals = db.from('goals')
  const { data, error } = await (Object.keys(row).length > 0
    ? goals.update(row).eq('id', id).select('id')
    : goals.select('id').eq('id', id))
  if (error) throw goalWriteError(error)
  if (data.length === 0) throw new GoalGoneError()
  if (links !== undefined && links.length > 0) await setLinks(db, id, links)
}

export async function deleteGoal(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('goals').delete().eq('id', id)
  if (error) throw error
}

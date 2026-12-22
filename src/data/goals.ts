import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { canBeChildOf, type Goal, type GoalLayer } from '../domain/goals'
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

/** `carried`: a cópia de uma meta trazida de outro período, com id que dois aparelhos calculam igual. */
export interface SaveGoalOptions {
  carried?: boolean
}

/**
 * Cria a meta e depois as ligações com tipos de bloco: não é atômico. Se as ligações falham, apaga a meta
 * para não sobrar uma pela metade. Se nem isso der, chamar de novo com o mesmo id conserta.
 *
 * Uma cópia trazida só entra se ainda não existir: se outro aparelho já a trouxe, o título, o progresso e as
 * ligações que ele mexeu ficam como estão, e a meta só é apagada na falha se foi esta chamada que a criou.
 */
export async function saveGoal(db: SupabaseClient, goal: Goal, { carried = false }: SaveGoalOptions = {}): Promise<void> {
  const row = goalToRow(goal)
  const { data, error } = carried
    ? await db.from('goals').upsert(row, { onConflict: 'id', ignoreDuplicates: true }).select('id')
    : await db.from('goals').upsert(row)
  if (error) throw goalWriteError(error)
  const created = !carried || (data?.length ?? 0) > 0
  try {
    if (carried) await addLinks(db, goal.id, goal.linkedTypeIds)
    else await setLinks(db, goal.id, goal.linkedTypeIds)
  } catch (linkError) {
    if (created) await deleteGoal(db, goal.id).catch(() => {}) // o erro que importa é o das ligações
    throw linkError
  }
}

/** Só acrescenta as ligações que faltam, sem tirar as que outro aparelho já mexeu. */
async function addLinks(db: SupabaseClient, goalId: string, typeIds: string[]): Promise<void> {
  if (typeIds.length === 0) return
  const rows = typeIds.map((typeId) => ({ goal_id: goalId, type_id: typeId }))
  const { error } = await db.from('goal_block_types').upsert(rows, { onConflict: 'goal_id,type_id', ignoreDuplicates: true })
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
}

/** Os campos que mudam depois de a meta existir. */
export type GoalPatch = Partial<Omit<Goal, 'id'>>

const RELEASE_BATCH = 100 // os ids vão no endereço do pedido, que tem tamanho máximo

/** Desfaz a ligação das metas que não cabem mais embaixo de `id`, na camada e no período novos dela. */
async function releaseChildren(db: SupabaseClient, id: string, patch: GoalPatch): Promise<void> {
  const { data, error } = await db.from('goals').select('layer, period').eq('id', id)
  if (error) throw error
  const [stored] = data as Pick<Goal, 'layer' | 'period'>[]
  if (!stored) throw new GoalGoneError()
  const moved = { layer: patch.layer ?? stored.layer, period: patch.period ?? stored.period }
  const ids = (await listChildGoals(db, id)).filter((child) => !canBeChildOf(child, moved)).map((child) => child.id)
  for (let i = 0; i < ids.length; i += RELEASE_BATCH) {
    const { error: releaseError } = await db.from('goals').update({ parent_id: null }).eq('parent_id', id).in('id', ids.slice(i, i + RELEASE_BATCH))
    if (releaseError) throw releaseError
  }
}

/**
 * Grava só os campos que vieram, e as ligações só se vieram. Se a meta já foi apagada em outro aparelho,
 * falha com `GoalGoneError`, sem trazê-la de volta. São dois passos: se falhar no meio, refazer com o mesmo patch
 * termina certo. Soltar as ligações vem antes: se a pessoa desistir, o tipo não fica "em uso" por uma meta
 * que não o mostra. Pela mesma razão, ao trocar de camada ou de período, antes de tudo saem as ligadas que
 * deixam de poder ter esta como meta-mãe.
 */
export async function updateGoal(db: SupabaseClient, id: string, patch: GoalPatch): Promise<void> {
  if (patch.layer !== undefined || patch.period !== undefined) await releaseChildren(db, id, patch)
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

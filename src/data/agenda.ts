import type { SupabaseClient } from '@supabase/supabase-js'
import { materializeWeek, type BaseBlock, type StoredWeek, type WeekBlock } from '../domain/agenda'
import { weekStart, type CalendarDate } from '../domain/dates'
import {
  baseBlockFromRow,
  baseBlockPatchToRow,
  baseBlockToRow,
  blockTypeFromRow,
  blockTypeToRow,
  weekBlockFromRow,
  weekBlockPatchToRow,
  weekBlockToRow,
} from './mappers'
import type { BlockType } from './records'
import type { BaseBlockRow, BlockTypeRow, WeekBlockRow } from './rows'

export class BlockTypeInUseError extends Error {
  constructor() {
    super('Este tipo está em uso e não pode ser apagado.')
    this.name = 'BlockTypeInUseError'
  }
}

/** O bloco usa um tipo que já foi apagado, em outro aparelho por exemplo. */
export class BlockTypeGoneError extends Error {
  constructor() {
    super('Este tipo de bloco não existe mais.')
    this.name = 'BlockTypeGoneError'
  }
}

/** O bloco não está no banco: foi apagado em outro aparelho, ou a cópia da semana parou no meio. */
export class WeekBlockGoneError extends Error {
  constructor() {
    super('Este bloco não está mais nesta semana.')
    this.name = 'WeekBlockGoneError'
  }
}

/** O bloco da rotina não está no banco: foi apagado em outro aparelho. */
export class BaseBlockGoneError extends Error {
  constructor() {
    super('Este bloco não está mais na rotina.')
    this.name = 'BaseBlockGoneError'
  }
}

export class WeekHasDoneBlocksError extends Error {
  constructor() {
    super('Essa semana já tem bloco feito, então ela fica como está.')
    this.name = 'WeekHasDoneBlocksError'
  }
}

export async function listBlockTypes(db: SupabaseClient): Promise<BlockType[]> {
  const { data, error } = await db
    .from('block_types')
    .select('*')
    .order('name', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return (data as BlockTypeRow[]).map(blockTypeFromRow)
}

/** Os campos que mudam depois de o tipo existir. */
export type BlockTypePatch = Partial<Omit<BlockType, 'id'>>

/** Cria o tipo. Repetir com o mesmo id não cria outro. */
export async function saveBlockType(db: SupabaseClient, type: BlockType): Promise<void> {
  const { error } = await db.from('block_types').upsert(blockTypeToRow(type))
  if (error) throw error
}

/** Grava só os campos que vieram. Se o tipo já foi apagado em outro aparelho, falha com `BlockTypeGoneError`, sem trazê-lo de volta. */
export async function updateBlockType(db: SupabaseClient, id: string, patch: BlockTypePatch): Promise<void> {
  const { data, error } = await db.from('block_types').update(patch).eq('id', id).select('id')
  if (error) throw error
  if (data.length === 0) throw new BlockTypeGoneError()
}

export async function deleteBlockType(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('block_types').delete().eq('id', id)
  if (error) {
    if (error.code === '23503') throw new BlockTypeInUseError()
    throw error
  }
}

export async function listBaseBlocks(db: SupabaseClient): Promise<BaseBlock[]> {
  const { data, error } = await db
    .from('base_blocks')
    .select('*')
    .order('weekday', { ascending: true })
    .order('start_time', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return (data as BaseBlockRow[]).map(baseBlockFromRow)
}

/** Os campos que mudam depois de o bloco existir. */
export type BaseBlockPatch = Partial<Omit<BaseBlock, 'id'>>

/** Cria o bloco. Repetir com o mesmo id não cria outro. */
export async function saveBaseBlock(db: SupabaseClient, block: BaseBlock): Promise<void> {
  const { error } = await db.from('base_blocks').upsert(baseBlockToRow(block))
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
}

/** Grava só os campos que vieram. Se o bloco já foi apagado em outro aparelho, falha com `BaseBlockGoneError`, sem trazê-lo de volta. */
export async function updateBaseBlock(db: SupabaseClient, id: string, patch: BaseBlockPatch): Promise<void> {
  const { data, error } = await db.from('base_blocks').update(baseBlockPatchToRow(patch)).eq('id', id).select('id')
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
  if (data.length === 0) throw new BaseBlockGoneError()
}

export async function deleteBaseBlock(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('base_blocks').delete().eq('id', id)
  if (error) throw error
}

function sortBlocks(rows: WeekBlockRow[]): WeekBlock[] {
  return rows
    .map(weekBlockFromRow)
    .sort((a, b) =>
      a.date !== b.date
        ? a.date < b.date ? -1 : 1
        : a.start !== b.start
          ? a.start < b.start ? -1 : 1
          : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
    )
}

async function ensureWeek(db: SupabaseClient, weekStartDate: CalendarDate): Promise<void> {
  const { error } = await db
    .from('weeks')
    .upsert({ week_start: weekStartDate }, { ignoreDuplicates: true })
  if (error) throw error
}

export async function getStoredWeek(
  db: SupabaseClient,
  weekStartDate: CalendarDate,
): Promise<StoredWeek | null> {
  const { data: week, error: weekError } = await db
    .from('weeks')
    .select('week_start')
    .eq('week_start', weekStartDate)
    .maybeSingle()
  if (weekError) throw weekError
  if (!week) return null

  const { data, error } = await db.from('week_blocks').select('*').eq('week_start', weekStartDate)
  if (error) throw error
  return { weekStart: weekStartDate, blocks: sortBlocks(data as WeekBlockRow[]) }
}

export async function listStoredWeeksFrom(
  db: SupabaseClient,
  fromWeekStart: CalendarDate,
): Promise<StoredWeek[]> {
  const { data: weeks, error: weeksError } = await db
    .from('weeks')
    .select('week_start')
    .gte('week_start', fromWeekStart)
    .order('week_start', { ascending: true })
  if (weeksError) throw weeksError

  const { data, error } = await db.from('week_blocks').select('*').gte('week_start', fromWeekStart)
  if (error) throw error
  const rows = data as WeekBlockRow[]

  return (weeks as { week_start: CalendarDate }[]).map((w) => ({
    weekStart: w.week_start,
    blocks: sortBlocks(rows.filter((r) => r.week_start === w.week_start)),
  }))
}

/** Grava blocos inteiros. Com `ignoreDuplicates`, os que já existem ficam como estão. */
async function upsertWeekBlocks(db: SupabaseClient, blocks: WeekBlock[], ignoreDuplicates = false): Promise<void> {
  if (blocks.length === 0) return
  const { error } = await db.from('week_blocks').upsert(blocks.map(weekBlockToRow), { ignoreDuplicates })
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
}

/**
 * Cria a semana, se faltar, e acrescenta os blocos que ela ainda não tem. Não confere se um deles foi
 * apagado em outro aparelho: para a cópia automática, use `ensureWeekCopy`.
 */
export async function saveWeekCopy(
  db: SupabaseClient,
  weekStartDate: CalendarDate,
  blocks: WeekBlock[],
): Promise<void> {
  await ensureWeek(db, weekStartDate)
  await upsertWeekBlocks(db, blocks, true)
}

/**
 * Cria a cópia da semana a partir da rotina. Uma semana que já existe no banco nunca é copiada de novo,
 * mesmo vazia: um bloco apagado em outro aparelho não volta. Rotina vazia não vira cópia.
 *
 * São duas gravações: a semana e, de uma vez, todos os blocos. Se a segunda falhar, tenta mais uma vez. Se
 * ainda assim não der, a semana fica guardada sem blocos, e a tela avisa e oferece `refillEmptyWeek`. Ela não
 * é apagada: isso levaria junto o que outro aparelho tivesse gravado nela nesse meio-tempo.
 */
export async function ensureWeekCopy(db: SupabaseClient, weekStartDate: CalendarDate, base: BaseBlock[]): Promise<void> {
  if (base.length === 0) return
  // O banco só devolve a linha para quem a criou: dois aparelhos ao mesmo tempo não copiam os dois.
  const { data, error } = await db
    .from('weeks')
    .upsert({ week_start: weekStartDate }, { ignoreDuplicates: true })
    .select('week_start')
  if (error) throw error
  if (data.length === 0) return
  const blocks = materializeWeek(weekStartDate, base)
  // Os ids são fixos e os repetidos são ignorados: tentar de novo não duplica nem desfaz nada.
  await upsertWeekBlocks(db, blocks, true).catch(() => upsertWeekBlocks(db, blocks, true))
}

/**
 * Traz a rotina para uma semana guardada sem nenhum bloco. Se ela já tem algum no banco, ou se a rotina
 * está vazia, não faz nada. Diz se trouxe.
 */
export async function refillEmptyWeek(db: SupabaseClient, weekStartDate: CalendarDate, base: BaseBlock[]): Promise<boolean> {
  if (base.length === 0) return false
  const week = await getStoredWeek(db, weekStartDate)
  if (week && week.blocks.length > 0) return false
  await saveWeekCopy(db, weekStartDate, materializeWeek(weekStartDate, base))
  return true
}

/**
 * Troca os blocos da semana por outros, só se nenhum foi feito (confere no banco na hora). Grava os novos
 * primeiro: se cair no meio, sobram blocos, nunca faltam, e repetir a troca limpa. Só apaga os que foram
 * lidos e continuam por fazer, então o que outro aparelho criar ou marcar nesse meio-tempo fica.
 */
export async function replaceWeek(db: SupabaseClient, weekStartDate: CalendarDate, blocks: WeekBlock[]): Promise<void> {
  const week = await getStoredWeek(db, weekStartDate)
  if (week?.blocks.some((block) => block.done)) throw new WeekHasDoneBlocksError()
  await ensureWeek(db, weekStartDate)
  await upsertWeekBlocks(db, blocks)

  const kept = new Set(blocks.map((block) => block.id))
  const old = (week?.blocks ?? []).map((block) => block.id).filter((id) => !kept.has(id))
  if (old.length === 0) return
  const { error } = await db.from('week_blocks').delete().in('id', old).eq('done', false)
  if (error) throw error
}

/** Os campos que mudam depois de o bloco existir. */
export type WeekBlockPatch = Partial<Omit<WeekBlock, 'id' | 'origin'>>

/**
 * Cria um bloco da semana. Repetir com o mesmo id não cria outro. Numa semana ainda sem cópia, quem chama
 * deve chamar `ensureWeekCopy` antes; senão a semana fica só com este bloco.
 */
export async function saveWeekBlock(db: SupabaseClient, block: WeekBlock): Promise<void> {
  await ensureWeek(db, weekStart(block.date))
  await upsertWeekBlocks(db, [block])
}

/** Grava só os campos que vieram. Se o bloco não está no banco, falha com `WeekBlockGoneError`, sem trazê-lo de volta. */
export async function updateWeekBlock(db: SupabaseClient, id: string, patch: WeekBlockPatch): Promise<void> {
  const { data, error } = await db.from('week_blocks').update(weekBlockPatchToRow(patch)).eq('id', id).select('id')
  if (error) throw error.code === '23503' ? new BlockTypeGoneError() : error
  if (data.length === 0) throw new WeekBlockGoneError()
}

export async function deleteWeekBlock(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('week_blocks').delete().eq('id', id)
  if (error) throw error
}

export async function deleteWeek(db: SupabaseClient, weekStartDate: CalendarDate): Promise<void> {
  const { error } = await db.from('weeks').delete().eq('week_start', weekStartDate)
  if (error) throw error
}

/**
 * Apaga a cópia da semana, para refazê-la, só se nenhum bloco dela foi feito. Confere no banco na hora:
 * o bloco pode ter sido marcado em outro aparelho.
 */
export async function deleteUndoneWeek(db: SupabaseClient, weekStartDate: CalendarDate): Promise<void> {
  const week = await getStoredWeek(db, weekStartDate)
  if (week?.blocks.some((block) => block.done)) throw new WeekHasDoneBlocksError()
  await deleteWeek(db, weekStartDate)
}

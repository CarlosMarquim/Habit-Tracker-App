import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToday } from '../../app/useToday'
import {
  BlockTypeInUseError,
  deleteBaseBlock,
  deleteBlockType,
  deleteWeek,
  saveBaseBlock,
  saveBlockType,
  updateBaseBlock,
  updateBlockType,
  type BaseBlockPatch,
  type BlockTypePatch,
} from '../../data/agenda'
import { baseBlocksQuery, blockTypesQuery, storedWeeksFromQuery } from '../../data/queries'
import type { BlockType } from '../../data/records'
import { supabase } from '../../data/supabase'
import { weeksToOfferRedo, type BaseBlock, type StoredWeek } from '../../domain/agenda'
import { weekStart, type CalendarDate } from '../../domain/dates'
import { CATEGORY_COLORS, categoryOf } from '../../ui/categoryColors'
import type { CategoryColor } from '../../ui/ColorSwatches'

/**
 * Todas as gravações da agenda (tipos, rotina base e semanas) usam o mesmo escopo: saem em ordem, então
 * o tipo novo chega ao banco antes do bloco que o usa.
 */
export const AGENDA_SCOPE = 'agenda'

/** Criar leva o item inteiro, com o id já pronto; editar leva só o que mudou. */
export type Write<T, Patch> = { create: T } | { id: string; patch: Patch }

function applyWrite<T extends { id: string }, Patch extends Partial<T>>(list: T[], write: Write<T, Patch>): T[] {
  if ('create' in write) return [...list.filter((item) => item.id !== write.create.id), write.create]
  return list.map((item) => (item.id === write.id ? { ...item, ...write.patch } : item))
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
/** As mesmas ordens do banco. */
const byName = (a: BlockType, b: BlockType) => a.name.localeCompare(b.name, 'pt-BR') || compare(a.id, b.id)
const byDayAndTime = (a: BaseBlock, b: BaseBlock) => a.weekday - b.weekday || compare(a.start, b.start) || compare(a.id, b.id)

/** A primeira cor que nenhum tipo usa. Com todas em uso, recomeça a volta. */
export function suggestedColor(types: BlockType[]): CategoryColor {
  const used = new Set(types.map((type) => categoryOf(type.color)))
  return CATEGORY_COLORS.find((color) => !used.has(color)) ?? CATEGORY_COLORS[types.length % CATEGORY_COLORS.length]
}

export interface BlockTypes {
  query: UseQueryResult<BlockType[]>
  types: BlockType[]
  /** A promessa falha se o banco recusar. */
  saveType(write: Write<BlockType, BlockTypePatch>): Promise<void>
  /** Falha com `BlockTypeInUseError`, sem aviso geral, se o tipo estiver em uso: a tela explica. */
  removeType(id: string): Promise<void>
}

export function useBlockTypes(): BlockTypes {
  const query = useQuery(blockTypesQuery(supabase))

  const save = useOptimistic<Write<BlockType, BlockTypePatch>>({
    scope: AGENDA_SCOPE,
    mutate: (write) =>
      'create' in write ? saveBlockType(supabase, write.create) : updateBlockType(supabase, write.id, write.patch),
    apply: (queryClient, write) =>
      queryClient.setQueryData<BlockType[]>(['blockTypes'], (list) => list && applyWrite(list, write).sort(byName)),
    keys: [['blockTypes']],
  })

  const remove = useOptimistic<string>({
    scope: AGENDA_SCOPE,
    mutate: (id) => deleteBlockType(supabase, id),
    apply: (queryClient, id) =>
      queryClient.setQueryData<BlockType[]>(['blockTypes'], (list) => list?.filter((type) => type.id !== id)),
    keys: [['blockTypes']],
    explained: (error) => error instanceof BlockTypeInUseError,
  })

  return { query, types: query.data ?? [], saveType: save.runAsync, removeType: remove.runAsync }
}

export interface Routine extends Omit<BlockTypes, 'query'> {
  /** O que a tela precisa para aparecer. As semanas guardadas ficam de fora: só servem ao aviso. */
  queries: UseQueryResult[]
  base: BaseBlock[]
  /** A promessa falha se o banco recusar. */
  saveBase(write: Write<BaseBlock, BaseBlockPatch>): Promise<void>
  removeBase(id: string): Promise<void>
  /** Semanas com cópia própria que dá para refazer a partir da rotina. */
  redoWeeks: CalendarDate[]
  /** Apaga a cópia da semana. A nova nasce quando a semana for aberta. */
  redoWeek(weekStart: CalendarDate): void
}

export function useRoutine(): Routine {
  const today = useToday()
  const { query: typesQuery, ...blockTypes } = useBlockTypes()
  const baseQuery = useQuery(baseBlocksQuery(supabase))
  const weeksQuery = useQuery(storedWeeksFromQuery(supabase, weekStart(today)))

  // Mudar a rotina também relê as semanas: o aviso não pode oferecer refazer uma que já tem bloco feito.
  const baseKeys = [['baseBlocks'], ['weeksFrom']]

  const save = useOptimistic<Write<BaseBlock, BaseBlockPatch>>({
    scope: AGENDA_SCOPE,
    mutate: (write) =>
      'create' in write ? saveBaseBlock(supabase, write.create) : updateBaseBlock(supabase, write.id, write.patch),
    apply: (queryClient, write) =>
      queryClient.setQueryData<BaseBlock[]>(['baseBlocks'], (list) => list && applyWrite(list, write).sort(byDayAndTime)),
    keys: baseKeys,
  })

  const remove = useOptimistic<string>({
    scope: AGENDA_SCOPE,
    mutate: (id) => deleteBaseBlock(supabase, id),
    apply: (queryClient, id) =>
      queryClient.setQueryData<BaseBlock[]>(['baseBlocks'], (list) => list?.filter((block) => block.id !== id)),
    keys: baseKeys,
  })

  const redo = useOptimistic<CalendarDate>({
    scope: AGENDA_SCOPE,
    mutate: (start) => deleteWeek(supabase, start),
    apply: (queryClient, start) => {
      queryClient.setQueryData<StoredWeek | null>(['week', start], null)
      queryClient.setQueriesData<StoredWeek[]>({ queryKey: ['weeksFrom'] }, (list) => list?.filter((week) => week.weekStart !== start))
    },
    keys: [['week'], ['weeksFrom']],
  })

  return {
    ...blockTypes,
    queries: [typesQuery, baseQuery],
    base: baseQuery.data ?? [],
    saveBase: save.runAsync,
    removeBase: remove.runAsync,
    redoWeeks: weeksToOfferRedo(weeksQuery.data ?? [], today),
    redoWeek: redo.run,
  }
}

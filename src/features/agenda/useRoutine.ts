import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import {
  BaseBlockGoneError,
  BlockTypeGoneError,
  BlockTypeInUseError,
  deleteBaseBlock,
  deleteBlockType,
  deleteUndoneWeek,
  listStoredWeeksFrom,
  saveBaseBlock,
  saveBlockType,
  updateBaseBlock,
  updateBlockType,
  WeekHasDoneBlocksError,
  type BaseBlockPatch,
  type BlockTypePatch,
} from '../../data/agenda'
import { baseBlocksQuery, blockTypesQuery, profileQuery, storedWeeksFromQuery } from '../../data/queries'
import type { BlockType } from '../../data/records'
import { supabase } from '../../data/supabase'
import { weeksToOfferRedo, type BaseBlock, type StoredWeek } from '../../domain/agenda'
import { weekStart, type CalendarDate } from '../../domain/dates'
import { CATEGORY_COLORS, categoryOf } from '../../ui/categoryColors'
import type { CategoryColor } from '../../ui/ColorSwatches'
import { AGENDA_SCOPE } from '../../offline/actions'
import { clearOutdated, markOutdated, useIsOutdated } from './outdatedWeeks'

/**
 * Todas as gravações da agenda (tipos, rotina base e semanas) usam o mesmo escopo: saem em ordem, então
 * o tipo novo chega ao banco antes do bloco que o usa.
 */
export { AGENDA_SCOPE } // definido em `offline/actions`, porque a marca de bloco é uma ação offline

/** Criar leva o item inteiro, com o id já pronto; editar leva só o que mudou. */
export type Write<T, Patch> = { create: T } | { id: string; patch: Patch }

export function applyWrite<T extends { id: string }, Patch extends Partial<T>>(list: T[], write: Write<T, Patch>): T[] {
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
  const toast = useToast()
  const queryClient = useQueryClient()
  const query = useQuery(blockTypesQuery(supabase))

  const save = useOptimistic<Write<BlockType, BlockTypePatch>>({
    scope: AGENDA_SCOPE,
    mutate: (write) =>
      'create' in write ? saveBlockType(supabase, write.create) : updateBlockType(supabase, write.id, write.patch),
    apply: (queryClient, write) =>
      queryClient.setQueryData<BlockType[]>(['blockTypes'], (list) => list && applyWrite(list, write).sort(byName)),
    keys: [['blockTypes']],
    explained: (error) => error instanceof BlockTypeGoneError,
  })

  async function saveType(write: Write<BlockType, BlockTypePatch>) {
    try {
      await save.runAsync(write)
    } catch (error) {
      if (error instanceof BlockTypeGoneError) {
        toast.show({ message: error.message, icon: 'fechar' })
        void queryClient.invalidateQueries({ queryKey: ['blockTypes'] })
      }
      throw error
    }
  }

  const remove = useOptimistic<string>({
    scope: AGENDA_SCOPE,
    mutate: (id) => deleteBlockType(supabase, id),
    apply: (queryClient, id) =>
      queryClient.setQueryData<BlockType[]>(['blockTypes'], (list) => list?.filter((type) => type.id !== id)),
    keys: [['blockTypes']],
    explained: (error) => error instanceof BlockTypeInUseError,
  })

  return { query, types: query.data ?? [], saveType, removeType: remove.runAsync }
}

export interface Routine extends Omit<BlockTypes, 'query'> {
  /** O que a tela precisa para aparecer. As semanas guardadas ficam de fora: só servem ao aviso. */
  queries: UseQueryResult[]
  base: BaseBlock[]
  /** A promessa falha se o banco recusar. */
  saveBase(write: Write<BaseBlock, BaseBlockPatch>): Promise<void>
  removeBase(id: string): Promise<void>
  /** Semanas que ficaram com o plano de antes da última mudança na rotina e ainda dá para refazer. */
  redoWeeks: CalendarDate[]
  /** Apaga a cópia da semana, se nada nela foi feito. A nova nasce quando a semana for aberta. */
  redoWeek(weekStart: CalendarDate): void
  /** Para de oferecer `redoWeeks`, até a rotina mudar de novo. */
  keepWeeks(): void
}

export function useRoutine(): Routine {
  const today = useToday()
  const toast = useToast()
  const queryClient = useQueryClient()
  const profileResult = useQuery(profileQuery(supabase))
  const userId = profileResult.data?.id
  const isOutdated = useIsOutdated(userId)
  const { query: typesQuery, ...blockTypes } = useBlockTypes()
  const baseQuery = useQuery(baseBlocksQuery(supabase))
  const weeksQuery = useQuery(storedWeeksFromQuery(supabase, weekStart(today)))

  // Mudar a rotina também relê as semanas: o aviso não pode oferecer refazer uma que já tem bloco feito.
  const baseKeys = [['baseBlocks'], ['weeksFrom']]

  /**
   * Lembra quais semanas já existiam. Faz parte da gravação: vale mesmo se a pessoa sair da tela, e uma
   * semana criada logo depois, que espera a vez no mesmo escopo, não entra.
   */
  async function rememberWeeks() {
    if (userId === undefined) return
    const stored = await listStoredWeeksFrom(supabase, weekStart(today)).catch(() => weeksQuery.data ?? [])
    markOutdated(userId, weeksToOfferRedo(stored, today))
  }

  const save = useOptimistic<Write<BaseBlock, BaseBlockPatch>>({
    scope: AGENDA_SCOPE,
    mutate: async (write) => {
      if ('create' in write) await saveBaseBlock(supabase, write.create)
      else await updateBaseBlock(supabase, write.id, write.patch)
      await rememberWeeks()
    },
    apply: (queryClient, write) =>
      queryClient.setQueryData<BaseBlock[]>(['baseBlocks'], (list) => list && applyWrite(list, write).sort(byDayAndTime)),
    keys: baseKeys,
    explained: (error) => error instanceof BlockTypeGoneError || error instanceof BaseBlockGoneError,
  })

  const remove = useOptimistic<string>({
    scope: AGENDA_SCOPE,
    mutate: async (id) => {
      await deleteBaseBlock(supabase, id)
      await rememberWeeks()
    },
    apply: (queryClient, id) =>
      queryClient.setQueryData<BaseBlock[]>(['baseBlocks'], (list) => list?.filter((block) => block.id !== id)),
    keys: baseKeys,
  })

  const redo = useOptimistic<CalendarDate>({
    scope: AGENDA_SCOPE,
    mutate: async (start) => {
      await deleteUndoneWeek(supabase, start)
      if (userId !== undefined) clearOutdated(userId, [start])
    },
    apply: (queryClient, start) => {
      queryClient.setQueryData<StoredWeek | null>(['week', start], null)
      queryClient.setQueriesData<StoredWeek[]>({ queryKey: ['weeksFrom'] }, (list) => list?.filter((week) => week.weekStart !== start))
    },
    keys: [['week'], ['weeksFrom']],
    explained: (error) => error instanceof WeekHasDoneBlocksError,
  })

  const redoWeeks = weeksToOfferRedo(weeksQuery.data ?? [], today).filter(isOutdated)

  return {
    ...blockTypes,
    queries: [typesQuery, baseQuery, profileResult],
    base: baseQuery.data ?? [],
    async saveBase(write) {
      try {
        await save.runAsync(write)
      } catch (error) {
        if (error instanceof BlockTypeGoneError || error instanceof BaseBlockGoneError) toast.show({ message: error.message, icon: 'fechar' })
        if (error instanceof BlockTypeGoneError) void queryClient.invalidateQueries({ queryKey: ['blockTypes'] })
        if (error instanceof BaseBlockGoneError) void queryClient.invalidateQueries({ queryKey: ['baseBlocks'] })
        throw error
      }
    },
    removeBase: remove.runAsync,
    redoWeeks,
    redoWeek(start) {
      redo.runAsync(start).catch((error: unknown) => {
        if (error instanceof WeekHasDoneBlocksError) toast.show({ message: error.message, icon: 'cadeado' })
      })
    },
    keepWeeks() {
      if (userId !== undefined) clearOutdated(userId, redoWeeks)
    },
  }
}

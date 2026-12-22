import { onlineManager, useQuery, useQueryClient, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import {
  BlockTypeGoneError,
  deleteWeekBlock,
  ensureWeekCopy,
  listBaseBlocks,
  refillEmptyWeek,
  replaceWeek,
  saveWeekBlock,
  updateWeekBlock,
  WeekBlockGoneError,
  WeekHasDoneBlocksError,
  type WeekBlockPatch,
} from '../../data/agenda'
import { baseBlocksQuery, profileQuery, storedWeekQuery } from '../../data/queries'
import type { BlockType } from '../../data/records'
import { supabase } from '../../data/supabase'
import {
  blocksForWeek,
  canEditWeek,
  canRepeatWeek,
  materializeWeek,
  repeatWeek,
  setBlockDone,
  shouldCopyWeek,
  type BaseBlock,
  type StoredWeek,
  type WeekBlock,
} from '../../domain/agenda'
import { addDays, type CalendarDate } from '../../domain/dates'
import { newId } from '../../lib/id'
import type { OfflineVars } from '../../offline/actions'
import { clearOutdated } from './outdatedWeeks'
import { AGENDA_SCOPE, applyWrite, useBlockTypes, type Write } from './useRoutine'

/**
 * De qual semana é a gravação e a rotina que estava na tela. Vão junto com ela porque, quando chegar a
 * vez de gravar ou de refazer a fila, a tela já pode estar em outra semana.
 */
interface OfWeek {
  start: CalendarDate
  base: BaseBlock[]
}
type BlockChange = { write: Write<WeekBlock, WeekBlockPatch> } | { remove: string }

/** Os mesmos para todas: a cópia e as mudanças também aparecem no aviso da rotina (`weeksFrom`). */
const KEYS = [['week'], ['weeksFrom']]
/** Quem copia da rotina do banco também a relê: a da tela pode ser outra. */
const COPY_KEYS = [...KEYS, ['baseBlocks']]

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
/** A mesma ordem do banco. */
const byDateAndTime = (a: WeekBlock, b: WeekBlock) => compare(a.date, b.date) || compare(a.start, b.start) || compare(a.id, b.id)

/** Muda a semana no cache. Sem cópia, parte da rotina: os ids são os mesmos que a cópia terá no banco. */
function changeWeek(queryClient: QueryClient, { start, base }: OfWeek, change: (blocks: WeekBlock[]) => WeekBlock[]) {
  queryClient.setQueryData<StoredWeek | null>(['week', start], (stored) =>
    stored === undefined ? undefined : { weekStart: start, blocks: [...change(blocksForWeek(start, base, stored))].sort(byDateAndTime) },
  )
}

/** Erros que a tela explica sozinha. */
const isGone = (error: unknown) => error instanceof WeekBlockGoneError || error instanceof BlockTypeGoneError

/** Cria a cópia se faltar, com a rotina do banco: a deste aparelho pode estar velha. */
async function ensureCopy(start: CalendarDate) {
  await ensureWeekCopy(supabase, start, await listBaseBlocks(supabase))
}

export interface Week {
  /** O que a tela precisa para aparecer. */
  queries: UseQueryResult[]
  types: BlockType[]
  blocks: WeekBlock[]
  /** Não há rotina base para seguir. */
  noRoutine: boolean
  /**
   * A semana está guardada sem nenhum bloco, e há rotina: ou foi esvaziada, ou a cópia parou no meio.
   * Não dá para saber qual, então a tela oferece `refill`.
   */
  empty: boolean
  editable: boolean
  canRepeat: boolean
  /** Marca com a duração planejada, ou desmarca e limpa a duração. */
  toggle(block: WeekBlock): void
  setMinutes(block: WeekBlock, minutes: number): void
  /**
   * Criar leva o bloco inteiro; editar, só o que mudou. A promessa falha se o banco recusar. Se o bloco não
   * está mais lá, avisa e termina bem: não há o que tentar de novo.
   */
  save(write: Write<WeekBlock, WeekBlockPatch>): Promise<void>
  remove(id: string): Promise<void>
  /** Troca todos os blocos pelos da semana anterior. */
  repeatPrevious(): void
  /** Traz a rotina para uma semana que está `empty`. */
  refill(): void
}

/**
 * Uma semana da agenda. Abrir a atual ou uma passada que ainda não tem cópia cria a cópia. Toda gravação
 * também garante a cópia antes, porque a automática pode ter falhado.
 * `withPrevious` lê a semana anterior, para `canRepeat`.
 */
export function useWeek(start: CalendarDate, { withPrevious = false } = {}): Week {
  const today = useToday()
  const toast = useToast()
  const queryClient = useQueryClient()
  const userId = useQuery(profileQuery(supabase)).data?.id
  const { query: typesQuery, types } = useBlockTypes()
  const baseQuery = useQuery(baseBlocksQuery(supabase))
  const weekQuery = useQuery(storedWeekQuery(supabase, start))
  const editable = canEditWeek(start, today)
  const previousStart = addDays(start, -7)
  const previousQuery = useQuery({ ...storedWeekQuery(supabase, previousStart), enabled: withPrevious && editable })

  const base = baseQuery.data ?? []
  const stored = weekQuery.data
  const loaded = stored !== undefined && baseQuery.data !== undefined
  const blocks = loaded ? blocksForWeek(start, base, stored) : []
  const previous = previousQuery.data === undefined ? [] : blocksForWeek(previousStart, base, previousQuery.data)
  const ofWeek: OfWeek = { start, base }

  const { runAsync: copy } = useOptimistic<OfWeek>({
    scope: AGENDA_SCOPE,
    mutate: (vars) => ensureCopy(vars.start),
    apply: (queryClient, vars) => changeWeek(queryClient, vars, (list) => list),
    keys: COPY_KEYS,
    explained: () => true, // a pessoa não pediu nada, e a rotina continua na tela
    background: true,
  })

  const change = useOptimistic<OfWeek & { change: BlockChange }>({
    scope: AGENDA_SCOPE,
    async mutate(vars) {
      await ensureCopy(vars.start)
      if ('remove' in vars.change) return deleteWeekBlock(supabase, vars.change.remove)
      const { write } = vars.change
      return 'create' in write ? saveWeekBlock(supabase, write.create) : updateWeekBlock(supabase, write.id, write.patch)
    },
    apply(queryClient, vars) {
      const { change } = vars
      changeWeek(queryClient, vars, (list) =>
        'remove' in change ? list.filter((block) => block.id !== change.remove) : applyWrite(list, change.write),
      )
    },
    keys: KEYS,
    explained: isGone,
  })

  const replace = useOptimistic<OfWeek & { blocks: WeekBlock[] }>({
    scope: AGENDA_SCOPE,
    mutate: (vars) => replaceWeek(supabase, vars.start, vars.blocks),
    apply: (queryClient, vars) => changeWeek(queryClient, vars, () => vars.blocks),
    keys: KEYS,
    explained: (error) => error instanceof WeekHasDoneBlocksError,
  })

  const refill = useOptimistic<OfWeek>({
    scope: AGENDA_SCOPE,
    async mutate(vars) {
      const filled = await refillEmptyWeek(supabase, vars.start, await listBaseBlocks(supabase))
      // Agora ela segue a rotina nova: não há o que refazer.
      if (filled && userId !== undefined) clearOutdated(userId, [vars.start])
    },
    apply: (queryClient, vars) =>
      changeWeek(queryClient, vars, (list) => (list.length > 0 ? list : materializeWeek(vars.start, vars.base))),
    keys: COPY_KEYS,
  })

  // Espera as leituras a caminho: a semana pode já existir, criada em outro aparelho.
  const settled = loaded && !weekQuery.isFetching && !baseQuery.isFetching
  const needsCopy = settled && shouldCopyWeek(start, today, base, stored)
  /**
   * Uma tentativa por semana a cada vez que a tela abre, dê no que der: a cópia pode falhar, ou dar certo sem
   * criar nada, se a rotina foi esvaziada em outro aparelho. Quando a rede volta, vale mais uma: sem internet
   * a cópia nem começa. A releitura que vem depois de enviar a fila faz a tela tentar.
   */
  const tried = useRef(new Set<CalendarDate>())
  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (online) tried.current.clear()
      }),
    [],
  )
  useEffect(() => {
    if (!needsCopy || tried.current.has(start)) return
    tried.current.add(start)
    copy({ start, base }).catch(() => {})
  })

  // Marcar e ajustar a duração são uma ação offline: sem internet, esperam na fila.
  const mark = useOptimistic({
    action: 'week.mark',
    apply: (queryClient, vars) => changeWeek(queryClient, vars, (list) => applyWrite(list, { id: vars.id, patch: vars.patch })),
    explained: isGone,
  })

  /** O bloco ou o tipo dele não existem mais: avisa e relê. */
  async function explainGone(saving: Promise<void>) {
    try {
      await saving
    } catch (error) {
      if (error instanceof WeekBlockGoneError) {
        toast.show({ message: error.message, icon: 'fechar' })
        // A semana já é relida; sem cópia, o bloco vinha da rotina deste aparelho.
        void queryClient.invalidateQueries({ queryKey: ['baseBlocks'] })
        return
      }
      if (error instanceof BlockTypeGoneError) {
        toast.show({ message: error.message, icon: 'fechar' })
        void queryClient.invalidateQueries({ queryKey: ['blockTypes'] })
      }
      throw error
    }
  }
  const save = (write: Write<WeekBlock, WeekBlockPatch>) => explainGone(change.runAsync({ ...ofWeek, change: { write } }))
  const setDone = (id: string, patch: OfflineVars['week.mark']['patch']) =>
    void explainGone(mark.runAsync({ ...ofWeek, id, patch })).catch(() => {}) // já avisado

  return {
    queries: [weekQuery, baseQuery, typesQuery],
    types,
    blocks,
    noRoutine: base.length === 0,
    empty: base.length > 0 && stored?.blocks.length === 0,
    editable,
    canRepeat: editable && canRepeatWeek(previous, blocks),
    toggle(block) {
      const { done, actualMinutes } = setBlockDone(block, !block.done)
      setDone(block.id, { done, actualMinutes })
    },
    // `done` vai junto: se outro aparelho desmarcou, não sobra duração num bloco por fazer.
    setMinutes: (block, minutes) => setDone(block.id, { done: true, actualMinutes: minutes }),
    save,
    remove: (id) => change.runAsync({ ...ofWeek, change: { remove: id } }),
    repeatPrevious() {
      replace.runAsync({ ...ofWeek, blocks: repeatWeek(previous, start, newId) }).catch((error: unknown) => {
        if (error instanceof WeekHasDoneBlocksError) toast.show({ message: error.message, icon: 'cadeado' })
      })
    },
    refill: () => refill.run(ofWeek),
  }
}

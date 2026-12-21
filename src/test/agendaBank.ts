import { vi } from 'vitest'
import * as agenda from '../data/agenda'
import type { BlockType } from '../data/records'
import { materializeWeek, type BaseBlock, type StoredWeek, type WeekBlock } from '../domain/agenda'
import { weekStart } from '../domain/dates'

/**
 * Banco de mentira da agenda, com as mesmas regras do de verdade: o bloco exige que o tipo exista, tipo
 * em uso não sai, e atualizar o que não existe não cria nada. O arquivo de teste precisa trocar as
 * funções de `src/data/agenda` por `vi.fn()`.
 */
export const bank: { types: BlockType[]; base: BaseBlock[]; weeks: StoredWeek[] } = { types: [], base: [], weeks: [] }

const upsert = <T extends { id: string }>(list: T[], item: T) => [...list.filter((x) => x.id !== item.id), item]
const patchIn = <T extends { id: string }>(list: T[], id: string, patch: Partial<Omit<T, 'id'>>) =>
  list.map((x) => (x.id === id ? { ...x, ...patch } : x))

export function resetBank(start: Partial<typeof bank> = {}) {
  Object.assign(bank, { types: [], base: [], weeks: [], ...start })
  vi.mocked(agenda.listBlockTypes).mockReset().mockImplementation(async () => bank.types)
  vi.mocked(agenda.listBaseBlocks).mockReset().mockImplementation(async () => bank.base)
  vi.mocked(agenda.listStoredWeeksFrom).mockReset().mockImplementation(async (_db, from) => bank.weeks.filter((w) => w.weekStart >= from))
  vi.mocked(agenda.saveBlockType).mockReset().mockImplementation(async (_db, type) => {
    bank.types = upsert(bank.types, type)
  })
  vi.mocked(agenda.updateBlockType).mockReset().mockImplementation(async (_db, id, patch) => {
    if (!bank.types.some((t) => t.id === id)) throw new agenda.BlockTypeGoneError()
    bank.types = patchIn(bank.types, id, patch)
  })
  vi.mocked(agenda.deleteBlockType).mockReset().mockImplementation(async (_db, id) => {
    if (bank.base.some((b) => b.typeId === id)) throw new agenda.BlockTypeInUseError()
    bank.types = bank.types.filter((t) => t.id !== id)
  })
  vi.mocked(agenda.saveBaseBlock).mockReset().mockImplementation(async (_db, block) => {
    if (!bank.types.some((t) => t.id === block.typeId)) throw new agenda.BlockTypeGoneError()
    bank.base = upsert(bank.base, block)
  })
  vi.mocked(agenda.updateBaseBlock).mockReset().mockImplementation(async (_db, id, patch) => {
    if (!bank.base.some((b) => b.id === id)) throw new agenda.BaseBlockGoneError()
    bank.base = patchIn(bank.base, id, patch)
  })
  vi.mocked(agenda.deleteBaseBlock).mockReset().mockImplementation(async (_db, id) => {
    bank.base = bank.base.filter((b) => b.id !== id)
  })
  vi.mocked(agenda.deleteUndoneWeek).mockReset().mockImplementation(async (_db, start) => {
    if (bank.weeks.some((w) => w.weekStart === start && w.blocks.some((b) => b.done))) throw new agenda.WeekHasDoneBlocksError()
    bank.weeks = bank.weeks.filter((w) => w.weekStart !== start)
  })
}

function needType(typeId: string | undefined) {
  if (typeId !== undefined && !bank.types.some((t) => t.id === typeId)) throw new agenda.BlockTypeGoneError()
}
const orderOf = (block: WeekBlock) => `${block.date} ${block.start} ${block.id}`
function putWeek(start: string, blocks: WeekBlock[]) {
  for (const block of blocks) needType(block.typeId)
  const sorted = [...blocks].sort((a, b) => (orderOf(a) < orderOf(b) ? -1 : 1))
  bank.weeks = [...bank.weeks.filter((w) => w.weekStart !== start), { weekStart: start, blocks: sorted }]
}
function inEveryWeek(change: (blocks: WeekBlock[]) => WeekBlock[]) {
  for (const week of bank.weeks) putWeek(week.weekStart, change(week.blocks))
}

/** A semana como está no banco; `undefined` se ainda não virou cópia. */
export const guardada = (start: string) => bank.weeks.find((w) => w.weekStart === start)

/** Liga também as gravações da semana. Chamar depois de `resetBank`, com essas funções trocadas por `vi.fn()`. */
export function mockWeeks() {
  vi.mocked(agenda.getStoredWeek).mockReset().mockImplementation(async (_db, start) => guardada(start) ?? null)
  vi.mocked(agenda.ensureWeekCopy).mockReset().mockImplementation(async (_db, start, base) => {
    if (base.length > 0 && !guardada(start)) putWeek(start, materializeWeek(start, base))
  })
  vi.mocked(agenda.refillEmptyWeek).mockReset().mockImplementation(async (_db, start, base) => {
    if (base.length === 0 || guardada(start)?.blocks.length) return false
    putWeek(start, materializeWeek(start, base))
    return true
  })
  vi.mocked(agenda.replaceWeek).mockReset().mockImplementation(async (_db, start, blocks) => {
    if (guardada(start)?.blocks.some((b) => b.done)) throw new agenda.WeekHasDoneBlocksError()
    putWeek(start, blocks)
  })
  vi.mocked(agenda.saveWeekBlock).mockReset().mockImplementation(async (_db, block) => {
    const start = weekStart(block.date)
    putWeek(start, upsert(guardada(start)?.blocks ?? [], block))
  })
  vi.mocked(agenda.updateWeekBlock).mockReset().mockImplementation(async (_db, id, patch) => {
    needType(patch.typeId)
    if (!bank.weeks.some((w) => w.blocks.some((b) => b.id === id))) throw new agenda.WeekBlockGoneError()
    inEveryWeek((blocks) => patchIn(blocks, id, patch))
  })
  vi.mocked(agenda.deleteWeekBlock).mockReset().mockImplementation(async (_db, id) => {
    inEveryWeek((blocks) => blocks.filter((b) => b.id !== id))
  })
}

export const tipo = (id: string, name: string, color = 'ardosia'): BlockType => ({ id, name, color })

export const bloco = (id: string, typeId: string, extra: Partial<BaseBlock> = {}): BaseBlock => ({
  id, typeId, weekday: 1, start: '08:00', end: '12:00', detail: null, ...extra,
})

/** Uma semana guardada com um bloco só. */
export const semana = (weekStart: string, done = false): StoredWeek => ({
  weekStart,
  blocks: [{
    id: `x@${weekStart}`, date: weekStart, start: '08:00', end: '09:00', typeId: 'fac', detail: null,
    done, actualMinutes: done ? 60 : null, origin: 'base',
  }],
})

import { vi } from 'vitest'
import * as agenda from '../data/agenda'
import type { BlockType } from '../data/records'
import type { BaseBlock, StoredWeek } from '../domain/agenda'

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

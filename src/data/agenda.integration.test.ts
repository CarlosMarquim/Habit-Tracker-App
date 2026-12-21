import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { materializeWeek, repeatWeek, setBlockDone, type BaseBlock } from '../domain/agenda'
import {
  BaseBlockGoneError,
  BlockTypeGoneError,
  BlockTypeInUseError,
  deleteBaseBlock,
  deleteBlockType,
  deleteUndoneWeek,
  deleteWeek,
  deleteWeekBlock,
  ensureWeekCopy,
  getStoredWeek,
  listBaseBlocks,
  listBlockTypes,
  listStoredWeeksFrom,
  refillEmptyWeek,
  replaceWeek,
  saveBaseBlock,
  saveBlockType,
  saveWeekBlock,
  saveWeekCopy,
  updateBaseBlock,
  updateBlockType,
  updateWeekBlock,
  WeekBlockGoneError,
  WeekHasDoneBlocksError,
} from './agenda'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'
import type { BlockType } from './records'

function makeType(overrides: Partial<BlockType> = {}): BlockType {
  return { id: crypto.randomUUID(), name: 'Treino', color: '#00aa00', ...overrides }
}

function makeBase(typeId: string, overrides: Partial<BaseBlock> = {}): BaseBlock {
  return {
    id: crypto.randomUUID(),
    weekday: 1,
    start: '06:00',
    end: '07:30',
    typeId,
    detail: null,
    ...overrides,
  }
}

describe('agenda (banco real)', () => {
  let a: TestUser

  beforeAll(async () => {
    a = await createTestUser()
  })

  afterEach(async () => {
    // Ordem segura para as chaves estrangeiras: semanas (levam os blocos), rotina base, tipos.
    for (const table of ['weeks', 'base_blocks', 'block_types']) {
      const { error } = await a.db.from(table).delete().eq('user_id', a.id)
      if (error) throw error
    }
  })

  afterAll(async () => {
    await deleteTestUsers(a)
  })

  it('salva, lista por nome e edita tipos de bloco', async () => {
    const b = makeType({ name: 'Estudo' })
    const t = makeType({ name: 'Treino' })
    await saveBlockType(a.db, t)
    await saveBlockType(a.db, b)
    expect((await listBlockTypes(a.db)).map((x) => x.id)).toEqual([b.id, t.id])

    await saveBlockType(a.db, { ...t, name: 'Natação', color: '#0000ff' })
    const again = await listBlockTypes(a.db)
    expect(again).toHaveLength(2)
    expect(again.find((x) => x.id === t.id)).toEqual({ id: t.id, name: 'Natação', color: '#0000ff' })
  })

  it('lista a rotina base por dia e horário, e apaga um bloco', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const late = makeBase(type.id, { weekday: 2, start: '05:00', end: '06:00' })
    const early = makeBase(type.id, { weekday: 1, start: '06:00', end: '07:00' })
    const earlier = makeBase(type.id, { weekday: 1, start: '05:00', end: '05:30' })
    await saveBaseBlock(a.db, late)
    await saveBaseBlock(a.db, early)
    await saveBaseBlock(a.db, earlier)

    expect((await listBaseBlocks(a.db)).map((x) => x.id)).toEqual([earlier.id, early.id, late.id])

    await deleteBaseBlock(a.db, early.id)
    expect((await listBaseBlocks(a.db)).map((x) => x.id)).toEqual([earlier.id, late.id])
  })

  it('atualizar tipo e bloco muda só os campos enviados e não recria o que foi apagado', async () => {
    const type = makeType()
    const other = makeType({ name: 'Estudo' })
    await saveBlockType(a.db, type)
    await saveBlockType(a.db, other)
    await updateBlockType(a.db, type.id, { name: 'Natação' })
    await updateBlockType(a.db, type.id, { color: 'musgo' })
    expect((await listBlockTypes(a.db)).find((t) => t.id === type.id)).toEqual({ id: type.id, name: 'Natação', color: 'musgo' })

    const block = makeBase(type.id, { detail: 'Piscina' })
    await saveBaseBlock(a.db, block)
    await updateBaseBlock(a.db, block.id, { weekday: 5, start: '07:00' })
    await updateBaseBlock(a.db, block.id, { detail: null, typeId: other.id, end: '08:00' })
    expect(await listBaseBlocks(a.db)).toEqual([
      { id: block.id, weekday: 5, start: '07:00', end: '08:00', detail: null, typeId: other.id },
    ])

    await deleteBaseBlock(a.db, block.id)
    await expect(updateBaseBlock(a.db, block.id, { weekday: 1 })).rejects.toBeInstanceOf(BaseBlockGoneError)
    expect(await listBaseBlocks(a.db)).toEqual([])
    await deleteBlockType(a.db, type.id)
    await expect(updateBlockType(a.db, type.id, { name: 'De volta' })).rejects.toBeInstanceOf(BlockTypeGoneError)
    expect((await listBlockTypes(a.db)).map((t) => t.id)).toEqual([other.id])
  })

  it('tipo em uso não pode ser apagado', async () => {
    const used = makeType({ name: 'Usado' })
    const free = makeType({ name: 'Livre' })
    await saveBlockType(a.db, used)
    await saveBlockType(a.db, free)
    await saveBaseBlock(a.db, makeBase(used.id))

    await expect(deleteBlockType(a.db, used.id)).rejects.toBeInstanceOf(BlockTypeInUseError)
    await expect(deleteBlockType(a.db, used.id)).rejects.toThrow(
      'Este tipo está em uso e não pode ser apagado.',
    )
    await deleteBlockType(a.db, free.id)
    expect((await listBlockTypes(a.db)).map((x) => x.id)).toEqual([used.id])
  })

  it('a cópia da semana guarda os blocos da rotina base', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const base = [
      makeBase(type.id, { weekday: 1, start: '06:00', end: '07:00' }),
      makeBase(type.id, { weekday: 3, start: '08:00', end: '09:00', detail: 'Série longa' }),
    ]
    for (const b of base) await saveBaseBlock(a.db, b)

    const blocks = materializeWeek('2026-12-21', base)
    await saveWeekCopy(a.db, '2026-12-21', blocks)

    const stored = await getStoredWeek(a.db, '2026-12-21')
    expect(stored?.weekStart).toBe('2026-12-21')
    expect(stored?.blocks).toEqual(blocks)
    expect(stored?.blocks.map((x) => x.id)).toEqual([
      `${base[0].id}@2026-12-21`,
      `${base[1].id}@2026-12-23`,
    ])
  })

  it('salvar a mesma cópia duas vezes não duplica', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const base = [makeBase(type.id), makeBase(type.id, { weekday: 2 })]
    for (const b of base) await saveBaseBlock(a.db, b)
    const blocks = materializeWeek('2026-12-21', base)

    await saveWeekCopy(a.db, '2026-12-21', blocks)
    await expect(saveWeekCopy(a.db, '2026-12-21', blocks)).resolves.toBeUndefined()

    expect((await getStoredWeek(a.db, '2026-12-21'))?.blocks).toHaveLength(2)
    const { data } = await a.db.from('weeks').select('*')
    expect(data).toHaveLength(1)
  })

  it('sem cópia, a semana é null', async () => {
    expect(await getStoredWeek(a.db, '2026-12-21')).toBeNull()
  })

  it('marcar um bloco salva a duração', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const base = [makeBase(type.id)]
    await saveBaseBlock(a.db, base[0])
    const blocks = materializeWeek('2026-12-21', base)
    await saveWeekCopy(a.db, '2026-12-21', blocks)

    await saveWeekBlock(a.db, setBlockDone(blocks[0], true))

    const [reloaded] = (await getStoredWeek(a.db, '2026-12-21'))!.blocks
    expect(reloaded.done).toBe(true)
    expect(reloaded.actualMinutes).toBe(90)
  })

  it('salvar um bloco numa semana sem cópia cria a semana; apagar o bloco o remove', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const base = [makeBase(type.id)]
    const [block] = materializeWeek('2026-12-21', base)

    await saveWeekBlock(a.db, block)
    expect((await getStoredWeek(a.db, '2026-12-21'))?.blocks).toEqual([block])

    await deleteWeekBlock(a.db, block.id)
    expect((await getStoredWeek(a.db, '2026-12-21'))?.blocks).toEqual([])
  })

  it('refazer a semana troca os blocos', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const oldBase = [makeBase(type.id, { weekday: 1 })]
    const newBase = [makeBase(type.id, { weekday: 4, start: '10:00', end: '11:00' })]
    await saveWeekCopy(a.db, '2026-12-21', materializeWeek('2026-12-21', oldBase))

    await deleteWeek(a.db, '2026-12-21')
    expect(await getStoredWeek(a.db, '2026-12-21')).toBeNull()
    await saveWeekCopy(a.db, '2026-12-21', materializeWeek('2026-12-21', newBase))

    const stored = await getStoredWeek(a.db, '2026-12-21')
    expect(stored?.blocks.map((x) => x.id)).toEqual([`${newBase[0].id}@2026-12-24`])
  })

  it('refazer recusa a semana com bloco feito e apaga a que não tem', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const blocks = materializeWeek('2026-12-21', [makeBase(type.id), makeBase(type.id, { weekday: 2 })])
    await saveWeekCopy(a.db, '2026-12-21', blocks)
    await saveWeekBlock(a.db, setBlockDone(blocks[0], true))

    await expect(deleteUndoneWeek(a.db, '2026-12-21')).rejects.toBeInstanceOf(WeekHasDoneBlocksError)
    expect((await getStoredWeek(a.db, '2026-12-21'))?.blocks).toHaveLength(2)

    await saveWeekBlock(a.db, setBlockDone(blocks[0], false))
    await deleteUndoneWeek(a.db, '2026-12-21')
    expect(await getStoredWeek(a.db, '2026-12-21')).toBeNull()
    await expect(deleteUndoneWeek(a.db, '2026-12-21')).resolves.toBeUndefined()
  })

  it('bloco com tipo que não existe mais falha com BlockTypeGoneError', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const block = makeBase(type.id)
    await saveBaseBlock(a.db, block)
    const gone = crypto.randomUUID()
    await expect(saveBaseBlock(a.db, makeBase(gone))).rejects.toBeInstanceOf(BlockTypeGoneError)
    await expect(updateBaseBlock(a.db, block.id, { typeId: gone })).rejects.toBeInstanceOf(BlockTypeGoneError)
  })

  it('lista as semanas planejadas a partir de uma data', async () => {
    const type = makeType()
    await saveBlockType(a.db, type)
    const base = [makeBase(type.id)]
    await saveWeekCopy(a.db, '2027-01-04', materializeWeek('2027-01-04', base))
    await saveWeekCopy(a.db, '2026-12-21', materializeWeek('2026-12-21', base))
    await saveWeekCopy(a.db, '2026-12-28', materializeWeek('2026-12-28', base))

    const weeks = await listStoredWeeksFrom(a.db, '2026-12-28')
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-28', '2027-01-04'])
    expect(weeks.every((w) => w.blocks.length === 1)).toBe(true)
  })

  describe('cópia da semana', () => {
    const SEMANA = '2026-12-21'

    async function comRotina() {
      const type = makeType()
      await saveBlockType(a.db, type)
      const base = [makeBase(type.id), makeBase(type.id, { weekday: 3, detail: 'Série longa' })]
      return { type, base, blocks: materializeWeek(SEMANA, base) }
    }

    it('ensureWeekCopy não traz de volta um bloco apagado por outro aparelho', async () => {
      const { base, blocks } = await comRotina()
      await ensureWeekCopy(a.db, SEMANA, base)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(blocks)

      await deleteWeekBlock(a.db, blocks[0].id)
      await ensureWeekCopy(a.db, SEMANA, base)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual([blocks[1]])

      // nem quando o apagado era o último
      await deleteWeekBlock(a.db, blocks[1].id)
      await ensureWeekCopy(a.db, SEMANA, base)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual([])
    })

    it('ensureWeekCopy chamado duas vezes não duplica blocos', async () => {
      const { base, blocks } = await comRotina()
      await Promise.all([ensureWeekCopy(a.db, SEMANA, base), ensureWeekCopy(a.db, SEMANA, base)])
      await ensureWeekCopy(a.db, SEMANA, base)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(blocks)
    })

    it('com a rotina vazia, ensureWeekCopy não cria a semana', async () => {
      await ensureWeekCopy(a.db, SEMANA, [])
      expect(await getStoredWeek(a.db, SEMANA)).toBeNull()
    })

    /** O mesmo banco, mas as `vezes` primeiras gravações de blocos falham. */
    function comFalhas(vezes: number): typeof a.db {
      let faltam = vezes
      const db = Object.create(a.db) as typeof a.db
      db.from = ((table: string) =>
        table === 'week_blocks' && faltam > 0
          ? {
              upsert: async () => {
                faltam -= 1
                return { error: new Error('a conexão caiu') }
              },
              select: () => a.db.from(table).select('*'),
            }
          : a.db.from(table)) as typeof a.db.from
      return db
    }

    it('se os blocos da cópia não entram na primeira vez, ela tenta de novo', async () => {
      const { base, blocks } = await comRotina()
      await ensureWeekCopy(comFalhas(1), SEMANA, base)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(blocks)
    })

    it('se continuam sem entrar, falha e deixa a semana vazia: apagá-la levaria o que outro aparelho gravasse no meio', async () => {
      const { base } = await comRotina()
      await expect(ensureWeekCopy(comFalhas(9), SEMANA, base)).rejects.toThrow('a conexão caiu')
      expect(await getStoredWeek(a.db, SEMANA)).toEqual({ weekStart: SEMANA, blocks: [] })
    })

    it('com a rotina vazia, refillEmptyWeek não cria a semana', async () => {
      expect(await refillEmptyWeek(a.db, SEMANA, [])).toBe(false)
      expect(await getStoredWeek(a.db, SEMANA)).toBeNull()
    })

    it('refillEmptyWeek preenche a cópia que ficou sem blocos e não mexe na que tem algum', async () => {
      const { base, blocks } = await comRotina()
      await saveWeekCopy(a.db, SEMANA, []) // a conexão caiu entre a semana e os blocos
      expect(await refillEmptyWeek(a.db, SEMANA, base)).toBe(true)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(blocks)

      await deleteWeekBlock(a.db, blocks[0].id)
      expect(await refillEmptyWeek(a.db, SEMANA, base)).toBe(false)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual([blocks[1]])
    })

    it('replaceWeek deixa só os blocos novos', async () => {
      const { type, base, blocks } = await comRotina()
      await ensureWeekCopy(a.db, SEMANA, base)
      const anterior = materializeWeek('2026-12-14', [makeBase(type.id, { weekday: 5, detail: 'Prova' })])
      const novos = repeatWeek(anterior, SEMANA, () => crypto.randomUUID())
      await replaceWeek(a.db, SEMANA, novos)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(novos)
      expect(blocks.map((b) => b.id)).not.toContain(novos[0].id)
      // tentar de novo depois de uma resposta perdida dá no mesmo
      await replaceWeek(a.db, SEMANA, novos)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual(novos)
    })

    it('replaceWeek recusa a semana com bloco feito e não grava nada', async () => {
      const { type, base, blocks } = await comRotina()
      await ensureWeekCopy(a.db, SEMANA, base)
      await updateWeekBlock(a.db, blocks[0].id, { done: true, actualMinutes: 90 })
      const novos = repeatWeek(materializeWeek('2026-12-14', [makeBase(type.id)]), SEMANA, () => crypto.randomUUID())
      await expect(replaceWeek(a.db, SEMANA, novos)).rejects.toBeInstanceOf(WeekHasDoneBlocksError)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks.map((b) => b.id)).toEqual(blocks.map((b) => b.id))
    })

    it('atualizar bloco da semana muda só os campos enviados; o que foi apagado falha com WeekBlockGoneError e não volta', async () => {
      const { base, blocks } = await comRotina()
      await ensureWeekCopy(a.db, SEMANA, base)
      await updateWeekBlock(a.db, blocks[0].id, { date: '2026-12-25', start: '07:00', end: '08:00', detail: 'Piscina' })
      await updateWeekBlock(a.db, blocks[0].id, { done: true, actualMinutes: 45 })
      expect((await getStoredWeek(a.db, SEMANA))?.blocks[1]).toEqual({
        ...blocks[0], date: '2026-12-25', start: '07:00', end: '08:00', detail: 'Piscina', done: true, actualMinutes: 45,
      })
      await updateWeekBlock(a.db, blocks[0].id, { done: false, actualMinutes: null })
      expect((await getStoredWeek(a.db, SEMANA))?.blocks[1]).toMatchObject({ done: false, actualMinutes: null })

      await deleteWeekBlock(a.db, blocks[0].id)
      await expect(updateWeekBlock(a.db, blocks[0].id, { done: true })).rejects.toBeInstanceOf(WeekBlockGoneError)
      expect((await getStoredWeek(a.db, SEMANA))?.blocks).toEqual([blocks[1]])
    })

    it('bloco da semana com tipo que não existe mais falha com BlockTypeGoneError', async () => {
      const { base, blocks } = await comRotina()
      await ensureWeekCopy(a.db, SEMANA, base)
      const gone = crypto.randomUUID()
      await expect(saveWeekBlock(a.db, { ...blocks[0], id: crypto.randomUUID(), typeId: gone })).rejects.toBeInstanceOf(BlockTypeGoneError)
      await expect(updateWeekBlock(a.db, blocks[0].id, { typeId: gone })).rejects.toBeInstanceOf(BlockTypeGoneError)
    })
  })
})

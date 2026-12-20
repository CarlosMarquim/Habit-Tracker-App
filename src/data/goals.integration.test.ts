import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { Goal } from '../domain/goals'
import { saveBlockType } from './agenda'
import { deleteGoal, listChildGoals, listGoals, saveGoal } from './goals'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: crypto.randomUUID(),
    layer: 'week',
    period: '2026-12-21',
    title: 'Meta',
    kind: 'number',
    target: 5,
    unit: 'h',
    manualProgress: 0,
    done: false,
    parentId: null,
    linkedTypeIds: [],
    autoMode: null,
    ...overrides,
  }
}

describe('metas (banco real)', () => {
  let a: TestUser

  async function makeType(name: string): Promise<string> {
    const id = crypto.randomUUID()
    await saveBlockType(a.db, { id, name, color: '#00aa00' })
    return id
  }

  beforeAll(async () => {
    a = await createTestUser()
  })

  afterEach(async () => {
    // Filhas antes das mães, metas antes dos tipos (chaves estrangeiras).
    for (const layer of ['week', 'month', 'year']) {
      const { error } = await a.db.from('goals').delete().eq('user_id', a.id).eq('layer', layer)
      if (error) throw error
    }
    const { error } = await a.db.from('block_types').delete().eq('user_id', a.id)
    if (error) throw error
  })

  afterAll(async () => {
    await deleteTestUsers(a)
  })

  it('meta automática volta com o modo e os tipos', async () => {
    const t1 = await makeType('Treino')
    const t2 = await makeType('Estudo')
    const goal = makeGoal({ autoMode: 'hours', linkedTypeIds: [t1, t2] })
    await saveGoal(a.db, goal)

    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded.autoMode).toBe('hours')
    expect([...loaded.linkedTypeIds].sort()).toEqual([t1, t2].sort())
    expect(loaded).toEqual({ ...goal, linkedTypeIds: loaded.linkedTypeIds })
  })

  it('trocar os tipos ligados substitui a lista', async () => {
    const t1 = await makeType('Treino')
    const t2 = await makeType('Estudo')
    const goal = makeGoal({ autoMode: 'times', linkedTypeIds: [t1, t2] })
    await saveGoal(a.db, goal)
    await saveGoal(a.db, { ...goal, linkedTypeIds: [t2] })

    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded.linkedTypeIds).toEqual([t2])

    await saveGoal(a.db, { ...goal, linkedTypeIds: [] })
    expect((await listGoals(a.db, 'week', '2026-12-21'))[0].linkedTypeIds).toEqual([])
  })

  it('lista só a camada e o período pedidos, por título', async () => {
    const b = makeGoal({ title: 'B' })
    const c = makeGoal({ title: 'A' })
    await saveGoal(a.db, b)
    await saveGoal(a.db, c)
    await saveGoal(a.db, makeGoal({ period: '2026-12-28' }))
    await saveGoal(a.db, makeGoal({ layer: 'month', period: '2026-12' }))

    expect((await listGoals(a.db, 'week', '2026-12-21')).map((g) => g.id)).toEqual([c.id, b.id])
  })

  it('a meta-mãe lista as filhas', async () => {
    const parent = makeGoal({ layer: 'month', period: '2026-12', title: 'Mãe' })
    await saveGoal(a.db, parent)
    const w1 = makeGoal({ title: 'B', parentId: parent.id })
    const w2 = makeGoal({ title: 'A', parentId: parent.id, period: '2026-12-28' })
    await saveGoal(a.db, w1)
    await saveGoal(a.db, w2)
    await saveGoal(a.db, makeGoal({ title: 'Solta' }))

    expect((await listChildGoals(a.db, parent.id)).map((g) => g.id)).toEqual([w2.id, w1.id])
  })

  it('meta de número sem alvo é salva', async () => {
    const goal = makeGoal({ target: null, unit: null })
    await saveGoal(a.db, goal)

    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded.target).toBeNull()
    expect(loaded.unit).toBeNull()
  })

  it('apaga uma meta e os vínculos dela', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ linkedTypeIds: [t1], autoMode: 'hours' })
    await saveGoal(a.db, goal)

    await deleteGoal(a.db, goal.id)

    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([])
    const { data } = await a.db.from('goal_block_types').select('*')
    expect(data).toEqual([])
  })
})

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { Goal } from '../domain/goals'
import { stableId } from '../lib/id'
import { BlockTypeGoneError, deleteBlockType, saveBlockType } from './agenda'
import { deleteGoal, GoalGoneError, listChildGoals, listGoals, ParentGoalGoneError, saveGoal, updateGoal } from './goals'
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

  it('trazer a mesma meta em dois aparelhos deixa uma só e não zera o progresso', async () => {
    const t1 = await makeType('Treino')
    const origin = makeGoal({ period: '2026-12-14', autoMode: 'hours', linkedTypeIds: [t1] })
    await saveGoal(a.db, origin)
    const copy = { ...origin, id: stableId('carry', origin.id, '2026-12-21'), period: '2026-12-21', manualProgress: 0 }

    await saveGoal(a.db, copy, { carried: true }) // primeiro aparelho
    await updateGoal(a.db, copy.id, { manualProgress: 3, title: 'Mudei o nome' })
    await saveGoal(a.db, copy, { carried: true }) // segundo aparelho, depois

    const week = await listGoals(a.db, 'week', '2026-12-21')
    expect(week).toHaveLength(1)
    expect(week[0]).toMatchObject({ id: copy.id, manualProgress: 3, title: 'Mudei o nome', linkedTypeIds: [t1] })
  })

  it('trazer de novo uma cópia que perdeu um tipo ligado não apaga a cópia', async () => {
    const t1 = await makeType('Treino')
    const t2 = await makeType('Estudo')
    const copy = makeGoal({ id: stableId('carry', 'x', '2026-12-21'), linkedTypeIds: [t1] })
    await saveGoal(a.db, copy, { carried: true })
    await saveGoal(a.db, { ...copy, linkedTypeIds: [t1, t2] }, { carried: true })
    expect((await listGoals(a.db, 'week', '2026-12-21'))[0].linkedTypeIds.sort()).toEqual([t1, t2].sort())
  })

  it('trocar os tipos ligados substitui a lista', async () => {
    const t1 = await makeType('Treino')
    const t2 = await makeType('Estudo')
    const goal = makeGoal({ autoMode: 'times', linkedTypeIds: [t1, t2] })
    await saveGoal(a.db, goal)
    await updateGoal(a.db, goal.id, { linkedTypeIds: [t2] })

    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded.linkedTypeIds).toEqual([t2])

    await updateGoal(a.db, goal.id, { linkedTypeIds: [] })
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

  it('apagar a meta-mãe solta as ligadas, sem apagá-las', async () => {
    const parent = makeGoal({ layer: 'month', period: '2026-12', title: 'Mãe' })
    const child = makeGoal({ parentId: parent.id })
    await saveGoal(a.db, parent)
    await saveGoal(a.db, child)
    await deleteGoal(a.db, parent.id)
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([{ ...child, parentId: null }])
  })

  it('a mãe que troca de camada solta só as ligadas que não cabem mais nela', async () => {
    const parent = makeGoal({ layer: 'year', period: '2026', title: 'Mãe' })
    const month = makeGoal({ layer: 'month', period: '2026-12', parentId: parent.id })
    const near = makeGoal({ title: 'A', parentId: parent.id })
    const far = makeGoal({ title: 'B', period: '2026-11-02', parentId: parent.id })
    for (const goal of [parent, month, near, far]) await saveGoal(a.db, goal)
    await updateGoal(a.db, parent.id, { title: 'Mãe 2' })
    expect(await listChildGoals(a.db, parent.id)).toHaveLength(3)

    await updateGoal(a.db, parent.id, { layer: 'month', period: '2026-12' })
    expect((await listChildGoals(a.db, parent.id)).map((g) => g.id)).toEqual([near.id])
    expect(await listGoals(a.db, 'week', '2026-11-02')).toEqual([{ ...far, parentId: null }])
    expect(await listGoals(a.db, 'month', '2026-12')).toContainEqual({ ...month, parentId: null })
  })

  it('se a troca de camada para no meio, refazer termina certo', async () => {
    const parent = makeGoal({ layer: 'month', period: '2026-12', title: 'Mãe' })
    const child = makeGoal({ parentId: parent.id })
    await saveGoal(a.db, parent)
    await saveGoal(a.db, child)
    // O banco recusa a mãe inexistente depois de as ligadas saírem.
    const moved = { layer: 'week' as const, period: '2026-12-21' }
    await expect(updateGoal(a.db, parent.id, { ...moved, parentId: crypto.randomUUID() })).rejects.toBeInstanceOf(ParentGoalGoneError)
    await updateGoal(a.db, parent.id, { ...moved, parentId: null })
    expect((await listGoals(a.db, 'week', '2026-12-21')).map((g) => g.parentId)).toEqual([null, null])
  })

  it('ligar a uma meta-mãe que já foi apagada diz o motivo, ao criar e ao editar', async () => {
    const orphan = makeGoal({ parentId: crypto.randomUUID() })
    await expect(saveGoal(a.db, orphan)).rejects.toBeInstanceOf(ParentGoalGoneError)
    const goal = makeGoal()
    await saveGoal(a.db, goal)
    await expect(updateGoal(a.db, goal.id, { parentId: crypto.randomUUID() })).rejects.toBeInstanceOf(ParentGoalGoneError)
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([goal])
  })

  it('meta de número sem alvo é salva', async () => {
    const goal = makeGoal({ target: null, unit: null })
    await saveGoal(a.db, goal)

    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded.target).toBeNull()
    expect(loaded.unit).toBeNull()
  })

  it('criar de novo com o mesmo id não duplica e vale o que veio por último', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ title: 'Antes' })
    await saveGoal(a.db, goal)
    const again: Goal = { ...goal, title: 'Depois', unit: null, autoMode: 'hours', linkedTypeIds: [t1] }
    await saveGoal(a.db, again)
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([again])
  })

  it('se as ligações da meta nova falham, ela não fica pela metade, e dá para tentar de novo', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ unit: null, autoMode: 'hours', linkedTypeIds: [crypto.randomUUID()] })
    await expect(saveGoal(a.db, goal)).rejects.toBeInstanceOf(BlockTypeGoneError)
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([])

    await saveGoal(a.db, { ...goal, linkedTypeIds: [t1] })
    expect((await listGoals(a.db, 'week', '2026-12-21'))[0].linkedTypeIds).toEqual([t1])
  })

  it('editar grava só os campos que vieram', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ autoMode: 'hours', linkedTypeIds: [t1] })
    await saveGoal(a.db, goal)
    await updateGoal(a.db, goal.id, { title: 'Outro título' })
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([{ ...goal, title: 'Outro título' }])
  })

  it('editar uma meta apagada em outro aparelho falha e não a traz de volta', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal()
    await saveGoal(a.db, goal)
    await deleteGoal(a.db, goal.id)
    await expect(updateGoal(a.db, goal.id, { title: 'Volta', autoMode: 'hours', linkedTypeIds: [t1] })).rejects.toBeInstanceOf(GoalGoneError)
    await expect(updateGoal(a.db, goal.id, { linkedTypeIds: [t1] })).rejects.toBeInstanceOf(GoalGoneError)
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([])
  })

  it('edição que falhou nas ligações termina certa ao ser refeita', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ manualProgress: 2 })
    await saveGoal(a.db, goal)
    const patch = { unit: null, autoMode: 'times' as const }
    await expect(updateGoal(a.db, goal.id, { ...patch, linkedTypeIds: [crypto.randomUUID()] })).rejects.toBeInstanceOf(BlockTypeGoneError)
    await updateGoal(a.db, goal.id, { ...patch, linkedTypeIds: [t1] })
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([{ ...goal, ...patch, linkedTypeIds: [t1] }])
  })

  it('deixar de ser automática solta as ligações primeiro: se o resto falha, o tipo não fica em uso', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ autoMode: 'hours', linkedTypeIds: [t1] })
    await saveGoal(a.db, goal)
    // O banco recusa o período inválido depois de as ligações saírem.
    await expect(updateGoal(a.db, goal.id, { kind: 'check', period: 'invalido', autoMode: null, linkedTypeIds: [] })).rejects.toBeTruthy()
    const [loaded] = await listGoals(a.db, 'week', '2026-12-21')
    expect(loaded).toMatchObject({ kind: 'number', linkedTypeIds: [] })
    await deleteBlockType(a.db, t1)
  })

  it('trocar de automática para concluir, ou de camada, não deixa ligação para trás', async () => {
    const t1 = await makeType('Treino')
    const goal = makeGoal({ autoMode: 'hours', linkedTypeIds: [t1] })
    await saveGoal(a.db, goal)
    await updateGoal(a.db, goal.id, { layer: 'month', period: '2026-12', autoMode: null, linkedTypeIds: [] })
    expect(await listGoals(a.db, 'week', '2026-12-21')).toEqual([])
    expect(await listGoals(a.db, 'month', '2026-12')).toEqual([{ ...goal, layer: 'month', period: '2026-12', autoMode: null, linkedTypeIds: [] }])
    const { data } = await a.db.from('goal_block_types').select('*')
    expect(data).toEqual([])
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

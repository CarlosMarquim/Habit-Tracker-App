import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'

const TABLES = [
  'habits',
  'habit_logs',
  'block_types',
  'base_blocks',
  'weeks',
  'week_blocks',
  'goals',
  'goal_block_types',
  'tasks',
] as const

describe('tabelas do app (banco real)', () => {
  let a: TestUser
  let b: TestUser

  beforeAll(async () => {
    a = await createTestUser()
    b = await createTestUser()
  })

  afterAll(async () => {
    await deleteTestUsers(a, b)
  })

  async function ok<T>(p: PromiseLike<{ data: T; error: { code?: string; message: string } | null }>) {
    const { data, error } = await p
    expect(error).toBeNull()
    return data
  }

  async function newBlockType(u: TestUser, name = 'Estudo') {
    const rows = await ok(
      u.db.from('block_types').insert({ name, color: '#336699' }).select().single(),
    )
    return rows as { id: string; name: string }
  }

  it('cada pessoa só vê os próprios dados', async () => {
    const habit = (await ok(
      a.db
        .from('habits')
        .insert({ name: 'Correr', icon: 'run', color: '#fff', position: 0 })
        .select()
        .single(),
    )) as { id: string }
    await ok(
      a.db.from('habit_logs').insert({ habit_id: habit.id, date: '2026-12-21', done: true }),
    )
    const type = await newBlockType(a)
    await ok(
      a.db.from('base_blocks').insert({
        weekday: 1,
        start_time: '08:00',
        end_time: '09:00',
        type_id: type.id,
      }),
    )
    await ok(a.db.from('weeks').insert({ week_start: '2026-12-21' }))
    await ok(
      a.db.from('week_blocks').insert({
        id: 'x@2026-12-21',
        week_start: '2026-12-21',
        date: '2026-12-21',
        start_time: '08:00',
        end_time: '09:00',
        type_id: type.id,
        origin: 'base',
      }),
    )
    const goal = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'year', period: '2026', title: 'Meta', kind: 'check' })
        .select()
        .single(),
    )) as { id: string }
    await ok(a.db.from('goal_block_types').insert({ goal_id: goal.id, type_id: type.id }))
    await ok(a.db.from('tasks').insert({ title: 'Tarefa' }))

    for (const table of TABLES) {
      const mine = await ok(a.db.from(table).select('*'))
      expect((mine as unknown[]).length, `A deve ver ${table}`).toBeGreaterThan(0)
      const theirs = await ok(b.db.from(table).select('*'))
      expect(theirs, `B não deve ver ${table}`).toEqual([])
    }
  })

  it('ninguém altera nem apaga dados de outra pessoa', async () => {
    const habit = (await ok(
      a.db
        .from('habits')
        .insert({ name: 'Ler', icon: 'book', color: '#000', position: 1 })
        .select()
        .single(),
    )) as { id: string }
    const task = (await ok(a.db.from('tasks').insert({ title: 'Original' }).select().single())) as {
      id: string
    }

    await b.db.from('habits').update({ name: 'x' }).eq('id', habit.id)
    await b.db.from('habits').delete().eq('id', habit.id)
    await b.db.from('tasks').update({ title: 'x' }).eq('id', task.id)
    await b.db.from('tasks').delete().eq('id', task.id)

    const h = await ok(a.db.from('habits').select('name').eq('id', habit.id))
    expect(h).toEqual([{ name: 'Ler' }])
    const t = await ok(a.db.from('tasks').select('title').eq('id', task.id))
    expect(t).toEqual([{ title: 'Original' }])
  })

  it('ninguém marca o hábito de outra pessoa', async () => {
    const habit = (await ok(
      a.db
        .from('habits')
        .insert({ name: 'Água', icon: 'drop', color: '#00f', position: 2 })
        .select()
        .single(),
    )) as { id: string }
    const { error } = await b.db
      .from('habit_logs')
      .insert({ habit_id: habit.id, date: '2026-12-21', done: true })
    expect(error).not.toBeNull()
    expect(['23503', '42501']).toContain(error!.code)
  })

  it('tipo de bloco em uso não pode ser apagado', async () => {
    // usado na rotina base
    const t1 = await newBlockType(a, 'Base')
    await ok(
      a.db.from('base_blocks').insert({
        weekday: 2,
        start_time: '10:00',
        end_time: '11:00',
        type_id: t1.id,
      }),
    )
    const d1 = await a.db.from('block_types').delete().eq('id', t1.id)
    expect(d1.error?.code).toBe('23503')

    // usado só num bloco da semana
    const t2 = await newBlockType(a, 'Semana')
    await ok(a.db.from('weeks').upsert({ week_start: '2026-12-14' }))
    await ok(
      a.db.from('week_blocks').insert({
        id: 'y@2026-12-14',
        week_start: '2026-12-14',
        date: '2026-12-14',
        type_id: t2.id,
        origin: 'adhoc',
      }),
    )
    const d2 = await a.db.from('block_types').delete().eq('id', t2.id)
    expect(d2.error?.code).toBe('23503')

    // ligado só a uma meta
    const t3 = await newBlockType(a, 'Meta')
    const goal = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'month', period: '2026-12', title: 'M', kind: 'number', target: 10 })
        .select()
        .single(),
    )) as { id: string }
    await ok(a.db.from('goal_block_types').insert({ goal_id: goal.id, type_id: t3.id }))
    const d3 = await a.db.from('block_types').delete().eq('id', t3.id)
    expect(d3.error?.code).toBe('23503')

    // renomear funciona
    await ok(a.db.from('block_types').update({ name: 'Renomeado' }).eq('id', t1.id))
    const renamed = await ok(a.db.from('block_types').select('name').eq('id', t1.id))
    expect(renamed).toEqual([{ name: 'Renomeado' }])
  })

  it('apagar a meta-mãe solta as filhas', async () => {
    const mother = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'year', period: '2027', title: 'Mãe', kind: 'check' })
        .select()
        .single(),
    )) as { id: string }
    const child = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'month', period: '2027-01', title: 'Filha', kind: 'check', parent_id: mother.id })
        .select()
        .single(),
    )) as { id: string }
    await ok(a.db.from('goals').delete().eq('id', mother.id))
    const rows = await ok(a.db.from('goals').select('id, parent_id').eq('id', child.id))
    expect(rows).toEqual([{ id: child.id, parent_id: null }])
  })

  it('a semana começa na segunda', async () => {
    const tuesday = await a.db.from('weeks').insert({ week_start: '2026-12-22' })
    expect(tuesday.error).not.toBeNull()
    const monday = await a.db.from('weeks').upsert({ week_start: '2026-12-21' })
    expect(monday.error).toBeNull()
  })

  it('bloco fora da semana é recusado', async () => {
    await ok(a.db.from('weeks').upsert({ week_start: '2026-12-21' }))
    const type = await newBlockType(a, 'Fora')
    const { error } = await a.db.from('week_blocks').insert({
      id: 'z@2026-12-28',
      week_start: '2026-12-21',
      date: '2026-12-28',
      type_id: type.id,
      origin: 'adhoc',
    })
    expect(error).not.toBeNull()
  })

  it('set_goal_block_types troca as ligações', async () => {
    const t1 = await newBlockType(a, 'T1')
    const t2 = await newBlockType(a, 'T2')
    const goal = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'week', period: '2026-12-21', title: 'Auto', kind: 'number', target: 5, auto_mode: 'hours' })
        .select()
        .single(),
    )) as { id: string }

    await ok(a.db.rpc('set_goal_block_types', { p_goal_id: goal.id, p_type_ids: [t1.id, t2.id] }))
    const both = (await ok(
      a.db.from('goal_block_types').select('type_id').eq('goal_id', goal.id),
    )) as { type_id: string }[]
    expect(both.map((r) => r.type_id).sort()).toEqual([t1.id, t2.id].sort())

    await ok(a.db.rpc('set_goal_block_types', { p_goal_id: goal.id, p_type_ids: [t2.id] }))
    const only = await ok(a.db.from('goal_block_types').select('type_id').eq('goal_id', goal.id))
    expect(only).toEqual([{ type_id: t2.id }])
  })

  it('ninguém aponta para o tipo ou a meta de outra pessoa', async () => {
    const typeA = await newBlockType(a, 'Do A')
    const goalA = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'year', period: '2026', title: 'Meta do A', kind: 'check' })
        .select()
        .single(),
    )) as { id: string }

    const block = await b.db.from('base_blocks').insert({
      weekday: 3,
      start_time: '08:00',
      end_time: '09:00',
      type_id: typeA.id,
    })
    expect(block.error).not.toBeNull()

    const child = await b.db
      .from('goals')
      .insert({ layer: 'month', period: '2026-12', title: 'Filha', kind: 'check', parent_id: goalA.id })
    expect(child.error).not.toBeNull()
  })

  it('set_goal_block_types não mexe em meta nem em tipo de outra pessoa', async () => {
    const typeA = await newBlockType(a, 'Ligado A')
    const goalA = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'week', period: '2026-12-21', title: 'Auto A', kind: 'number', target: 5, auto_mode: 'hours' })
        .select()
        .single(),
    )) as { id: string }
    await ok(a.db.rpc('set_goal_block_types', { p_goal_id: goalA.id, p_type_ids: [typeA.id] }))

    // B tenta mexer na meta de A: erro ou sem efeito; as ligações de A ficam iguais
    await b.db.rpc('set_goal_block_types', { p_goal_id: goalA.id, p_type_ids: [] })
    const links = await ok(a.db.from('goal_block_types').select('type_id').eq('goal_id', goalA.id))
    expect(links).toEqual([{ type_id: typeA.id }])

    // B na própria meta, mas com tipo de A: erro
    const goalB = (await ok(
      b.db
        .from('goals')
        .insert({ layer: 'week', period: '2026-12-21', title: 'Auto B', kind: 'number', target: 5, auto_mode: 'hours' })
        .select()
        .single(),
    )) as { id: string }
    const res = await b.db.rpc('set_goal_block_types', { p_goal_id: goalB.id, p_type_ids: [typeA.id] })
    expect(res.error).not.toBeNull()
    const bLinks = await ok(b.db.from('goal_block_types').select('type_id').eq('goal_id', goalB.id))
    expect(bLinks).toEqual([])
  })

  it('sem entrar na conta, nada é visível nem executável', async () => {
    const anon = createClient(
      process.env.VITE_SUPABASE_URL!,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    )
    for (const table of [...TABLES, 'profiles']) {
      const { data, error } = await anon.from(table).select('*')
      expect(error !== null || (data ?? []).length === 0, `anônimo não deve ler ${table}`).toBe(true)
    }
    const goal = (await ok(
      a.db
        .from('goals')
        .insert({ layer: 'year', period: '2028', title: 'Anon', kind: 'check' })
        .select()
        .single(),
    )) as { id: string }
    const rpc = await anon.rpc('set_goal_block_types', { p_goal_id: goal.id, p_type_ids: [] })
    expect(rpc.error).not.toBeNull()
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { archiveHabit } from '../domain/habits'
import { deleteHabit, listDone, listHabits, saveHabit, setHabitDone } from './habits'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'
import type { HabitRecord } from './records'

function makeHabit(overrides: Partial<HabitRecord> = {}): HabitRecord {
  return {
    id: crypto.randomUUID(),
    name: 'Correr',
    icon: 'run',
    color: '#ff0000',
    targetText: null,
    position: 1,
    periods: [{ start: '2026-12-01', end: null }],
    ...overrides,
  }
}

describe('hábitos (banco real)', () => {
  let a: TestUser

  beforeAll(async () => {
    a = await createTestUser()
  })

  afterAll(async () => {
    await deleteTestUsers(a)
  })

  it('salva, lista na ordem e edita um hábito', async () => {
    const second = makeHabit({ name: 'Ler', position: 2 })
    const first = makeHabit({ name: 'Correr', position: 1 })
    await saveHabit(a.db, second)
    await saveHabit(a.db, first)

    const listed = await listHabits(a.db)
    expect(listed.map((h) => h.id)).toEqual([first.id, second.id])

    await saveHabit(a.db, { ...first, name: 'Pedalar' })
    const again = await listHabits(a.db)
    expect(again).toHaveLength(2)
    expect(again[0].name).toBe('Pedalar')

    await deleteHabit(a.db, first.id)
    await deleteHabit(a.db, second.id)
  })

  it('arquivar e desarquivar ficam salvos', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await saveHabit(a.db, archiveHabit(habit, '2026-12-20') as HabitRecord)

    const [reloaded] = await listHabits(a.db)
    expect(reloaded.periods).toEqual([{ start: '2026-12-01', end: '2026-12-20' }])
    await deleteHabit(a.db, habit.id)
  })

  it('marcar duas vezes é o mesmo que marcar uma', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)

    const done = await listDone(a.db, '2026-12-20', '2026-12-20')
    expect(done.get('2026-12-20')?.has(habit.id)).toBe(true)
    await deleteHabit(a.db, habit.id)
  })

  it('desmarcar um dia não mexe nos outros', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await setHabitDone(a.db, habit.id, '2026-12-19', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', false)

    const done = await listDone(a.db, '2026-12-19', '2026-12-20')
    expect(done.get('2026-12-19')?.has(habit.id)).toBe(true)
    expect(done.get('2026-12-20')?.has(habit.id) ?? false).toBe(false)
    await deleteHabit(a.db, habit.id)
  })

  it('apagar o hábito leva os registros dele', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await setHabitDone(a.db, habit.id, '2026-12-19', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)
    await deleteHabit(a.db, habit.id)

    const done = await listDone(a.db, '2026-12-19', '2026-12-20')
    expect(done.size).toBe(0)
    const { data } = await a.db.from('habit_logs').select('*').eq('habit_id', habit.id)
    expect(data).toEqual([])
  })
})

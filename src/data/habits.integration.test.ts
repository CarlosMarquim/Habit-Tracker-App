import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { archiveHabit } from '../domain/habits'
import { deleteHabit, HabitGoneError, listDone, listHabits, reorderHabits, saveHabit, saveHabits, setHabitDone, updateHabit } from './habits'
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
  let b: TestUser

  beforeAll(async () => {
    a = await createTestUser()
    b = await createTestUser()
  })

  afterAll(async () => {
    await deleteTestUsers(a, b)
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

    const done = await listDone(a.db, '2026-12-20')
    expect(done.get('2026-12-20')?.has(habit.id)).toBe(true)
    await deleteHabit(a.db, habit.id)
  })

  it('desmarcar um dia não mexe nos outros', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await setHabitDone(a.db, habit.id, '2026-12-19', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', false)

    const done = await listDone(a.db, '2026-12-19')
    expect(done.get('2026-12-19')?.has(habit.id)).toBe(true)
    expect(done.get('2026-12-20')?.has(habit.id) ?? false).toBe(false)
    // lê de `from` em diante: o dia anterior fica de fora
    const later = await listDone(a.db, '2026-12-20')
    expect(later.has('2026-12-19')).toBe(false)
    await deleteHabit(a.db, habit.id)
  })

  it('apagar o hábito leva os registros dele', async () => {
    const habit = makeHabit()
    await saveHabit(a.db, habit)
    await setHabitDone(a.db, habit.id, '2026-12-19', true)
    await setHabitDone(a.db, habit.id, '2026-12-20', true)
    await deleteHabit(a.db, habit.id)

    const done = await listDone(a.db, '2026-12-19')
    expect(done.size).toBe(0)
    const { data } = await a.db.from('habit_logs').select('*').eq('habit_id', habit.id)
    expect(data).toEqual([])
  })

  it('listDone devolve mais de 1000 registros e ignora os desmarcados', async () => {
    const habits = [makeHabit({ position: 1 }), makeHabit({ position: 2 }), makeHabit({ position: 3 })]
    for (const h of habits) await saveHabit(a.db, h)

    const start = Date.UTC(2025, 0, 1)
    const days = Array.from({ length: 350 }, (_, i) =>
      new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    )
    const rows = habits.flatMap((h) => days.map((date) => ({ habit_id: h.id, date, done: true })))
    expect(rows.length).toBeGreaterThan(1000)
    const off = { habit_id: habits[0].id, date: '2024-01-01', done: false }

    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await a.db.from('habit_logs').insert(rows.slice(i, i + 500))
      expect(error).toBeNull()
    }
    const { error } = await a.db.from('habit_logs').insert(off)
    expect(error).toBeNull()

    const done = await listDone(a.db, '2024-01-01')
    let total = 0
    for (const ids of done.values()) total += ids.size
    expect(total).toBe(rows.length)
    expect(done.has('2024-01-01')).toBe(false)
    expect(done.get(days[349])?.size).toBe(3)

    for (const h of habits) await deleteHabit(a.db, h.id)
  })

  it('saveHabits grava a nova ordem de uma vez e outro usuário não consegue alterá-la', async () => {
    const um = makeHabit({ name: 'Um', position: 1 })
    const dois = makeHabit({ name: 'Dois', position: 2 })
    const tres = makeHabit({ name: 'Três', position: 3 })
    await saveHabits(a.db, [um, dois, tres])
    expect((await listHabits(a.db)).map((h) => h.name)).toEqual(['Um', 'Dois', 'Três'])

    await saveHabits(a.db, [
      { ...tres, position: 1 },
      { ...um, position: 2 },
      { ...dois, position: 3 },
    ])
    expect((await listHabits(a.db)).map((h) => h.name)).toEqual(['Três', 'Um', 'Dois'])

    // O outro usuário tenta trocar a ordem (e o nome) dos hábitos de A: o banco recusa ou ignora.
    await saveHabits(b.db, [{ ...um, name: 'Invadido', position: 9 }]).catch(() => {})
    const depois = await listHabits(a.db)
    expect(depois.map((h) => [h.name, h.position])).toEqual([['Três', 1], ['Um', 2], ['Dois', 3]])
    expect(await listHabits(b.db)).toEqual([])

    for (const h of [um, dois, tres]) await deleteHabit(a.db, h.id)
  })

  it('updateHabit muda só as colunas enviadas, não mexe na linha de outro usuário e não recria apagado', async () => {
    const habit = makeHabit({ name: 'Original', icon: 'livro', targetText: '10 min', position: 7 })
    await saveHabit(a.db, habit)

    await updateHabit(a.db, habit.id, { name: 'Novo nome' })
    let [row] = await listHabits(a.db)
    expect(row).toEqual({ ...habit, name: 'Novo nome' })

    await updateHabit(a.db, habit.id, { periods: [{ start: '2026-12-01', end: '2026-12-10' }], targetText: null })
    ;[row] = await listHabits(a.db)
    expect(row).toEqual({ ...habit, name: 'Novo nome', targetText: null, periods: [{ start: '2026-12-01', end: '2026-12-10' }] })

    await updateHabit(b.db, habit.id, { name: 'Invadido' }).catch(() => {})
    ;[row] = await listHabits(a.db)
    expect(row.name).toBe('Novo nome')

    await deleteHabit(a.db, habit.id)
    await expect(updateHabit(a.db, habit.id, { name: 'Fantasma' })).rejects.toBeInstanceOf(HabitGoneError)
    expect(await listHabits(a.db)).toEqual([])
  })

  it('reorderHabits muda só a posição, relê o banco e não recria nem desarquiva', async () => {
    const x = makeHabit({ name: 'X', position: 1 })
    const y = makeHabit({ name: 'Y', position: 2 })
    const z = makeHabit({ name: 'Z', position: 3 })
    const w = makeHabit({ name: 'W', position: 4 })
    await saveHabits(a.db, [x, y, z, w])
    // em outro aparelho: Y foi arquivado, W foi apagado e X foi renomeado
    await updateHabit(a.db, y.id, { periods: [{ start: '2026-12-01', end: '2026-12-05' }] })
    await updateHabit(a.db, x.id, { name: 'X novo' })
    await deleteHabit(a.db, w.id)

    await reorderHabits(a.db, [z.id, w.id, x.id]) // este aparelho ainda conhece o W
    const listed = await listHabits(a.db)
    expect(listed.map((h) => [h.name, h.position])).toEqual([['Z', 1], ['X novo', 2], ['Y', 3]])
    expect(listed[2].periods).toEqual([{ start: '2026-12-01', end: '2026-12-05' }])
    expect(listed.some((h) => h.id === w.id)).toBe(false)

    for (const h of [x, y, z]) await deleteHabit(a.db, h.id)
  })
})

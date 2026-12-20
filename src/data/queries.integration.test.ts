import type { QueryClient } from '@tanstack/react-query'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { saveHabit } from './habits'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'
import {
  baseBlocksQuery,
  blockTypesQuery,
  childGoalsQuery,
  createQueryClient,
  doneQuery,
  goalsQuery,
  habitsQuery,
  profileQuery,
  storedWeekQuery,
  storedWeeksFromQuery,
  tasksQuery,
} from './queries'

describe('consultas do TanStack Query (banco real)', () => {
  let a: TestUser
  let client: QueryClient

  beforeAll(async () => {
    a = await createTestUser()
    client = createQueryClient()
  })

  afterAll(async () => {
    client?.clear()
    await deleteTestUsers(a)
  })

  it('devolve os hábitos salvos', async () => {
    const id = crypto.randomUUID()
    await saveHabit(a.db, {
      id,
      name: 'Correr',
      icon: 'run',
      color: '#ff0000',
      targetText: null,
      position: 1,
      periods: [{ start: '2026-12-01', end: null }],
    })
    const habits = await client.fetchQuery(habitsQuery(a.db))
    expect(habits.map((h) => h.id)).toEqual([id])
  })

  it('devolve null para semana sem cópia', async () => {
    expect(await client.fetchQuery(storedWeekQuery(a.db, '2026-12-21'))).toBeNull()
  })

  it('as chaves são exatamente as combinadas', () => {
    const db = a.db
    expect(profileQuery(db).queryKey).toEqual(['profile'])
    expect(habitsQuery(db).queryKey).toEqual(['habits'])
    expect(doneQuery(db, '2026-12-01', '2026-12-31').queryKey).toEqual([
      'done',
      '2026-12-01',
      '2026-12-31',
    ])
    expect(blockTypesQuery(db).queryKey).toEqual(['blockTypes'])
    expect(baseBlocksQuery(db).queryKey).toEqual(['baseBlocks'])
    expect(storedWeekQuery(db, '2026-12-21').queryKey).toEqual(['week', '2026-12-21'])
    expect(storedWeeksFromQuery(db, '2026-12-21').queryKey).toEqual(['weeksFrom', '2026-12-21'])
    expect(goalsQuery(db, 'year', '2026').queryKey).toEqual(['goals', 'year', '2026'])
    expect(childGoalsQuery(db, 'p1').queryKey).toEqual(['childGoals', 'p1'])
    expect(tasksQuery(db).queryKey).toEqual(['tasks'])
  })

  it('o cliente guarda os dados por 30 segundos', () => {
    expect(client.getDefaultOptions().queries?.staleTime).toBe(30_000)
  })
})

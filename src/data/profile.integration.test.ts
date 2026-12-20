import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestUser, deleteTestUser, type TestUser } from './integration-helpers'

describe('perfis (banco real)', () => {
  let a: TestUser
  let b: TestUser

  beforeAll(async () => {
    a = await createTestUser()
    b = await createTestUser()
  })

  afterAll(async () => {
    if (a) await deleteTestUser(a)
    if (b) await deleteTestUser(b)
  })

  it('todo usuário novo ganha um perfil', async () => {
    const { data, error } = await a.db.from('profiles').select('*')
    expect(error).toBeNull()
    expect(data).toHaveLength(1)
    expect(data![0].id).toBe(a.id)
    expect(data![0].theme).toBe('system')
  })

  it('ninguém lê o perfil de outra pessoa', async () => {
    const { data, error } = await b.db.from('profiles').select('*').eq('id', a.id)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it('ninguém altera o perfil de outra pessoa', async () => {
    await b.db.from('profiles').update({ name: 'x' }).eq('id', a.id)
    const { data, error } = await a.db.from('profiles').select('name').eq('id', a.id).single()
    expect(error).toBeNull()
    expect(data!.name).not.toBe('x')
  })
})

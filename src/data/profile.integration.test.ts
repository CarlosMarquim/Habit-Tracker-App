import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getProfile, updateProfile } from './profile'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'

describe('perfis (banco real)', () => {
  let a: TestUser
  let b: TestUser

  beforeAll(async () => {
    a = await createTestUser()
    b = await createTestUser()
  })

  afterAll(async () => {
    await deleteTestUsers(a, b)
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

  it('o perfil pode mudar de nome e tema', async () => {
    await updateProfile(a.db, { name: 'Carlos', theme: 'dark' })
    expect(await getProfile(a.db)).toEqual({ id: a.id, name: 'Carlos', theme: 'dark' })
  })
})

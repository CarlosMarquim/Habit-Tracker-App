import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { Task } from '../domain/tasks'
import { createTestUser, deleteTestUsers, type TestUser } from './integration-helpers'
import { deleteTask, listTasks, saveTask, TaskGoneError, updateTask } from './tasks'

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: crypto.randomUUID(),
    title: 'Tarefa',
    due: null,
    createdAt: '2026-12-20T10:00:00.000Z',
    completedOn: null,
    ...overrides,
  }
}

describe('tarefas (banco real)', () => {
  let a: TestUser

  beforeAll(async () => {
    a = await createTestUser()
  })

  afterEach(async () => {
    const { error } = await a.db.from('tasks').delete().eq('user_id', a.id)
    if (error) throw error
  })

  afterAll(async () => {
    await deleteTestUsers(a)
  })

  it('tarefa criada no aparelho mantém o id e a hora', async () => {
    const task = makeTask({ due: '2026-12-25' })
    await saveTask(a.db, task)

    expect(await listTasks(a.db)).toEqual([task])
  })

  it('concluir e desfazer uma tarefa', async () => {
    const task = makeTask()
    await saveTask(a.db, task)

    await updateTask(a.db, task.id, { completedOn: '2026-12-20' })
    expect((await listTasks(a.db))[0].completedOn).toBe('2026-12-20')

    await updateTask(a.db, task.id, { completedOn: null })
    expect(await listTasks(a.db)).toEqual([task])
  })

  it('atualizar muda só os campos enviados e não recria tarefa apagada', async () => {
    const task = makeTask({ due: '2026-12-25' })
    await saveTask(a.db, task)
    await updateTask(a.db, task.id, { completedOn: '2026-12-20' })
    await updateTask(a.db, task.id, { title: 'Outro título' })
    await updateTask(a.db, task.id, { due: null })
    expect(await listTasks(a.db)).toEqual([{ ...task, title: 'Outro título', due: null, completedOn: '2026-12-20' }])

    await deleteTask(a.db, task.id)
    await expect(updateTask(a.db, task.id, { completedOn: null })).rejects.toBeInstanceOf(TaskGoneError)
    expect(await listTasks(a.db)).toEqual([])
  })

  it('criar de novo com o mesmo id não duplica nem muda a que existe', async () => {
    const task = makeTask()
    await saveTask(a.db, task)
    await updateTask(a.db, task.id, { completedOn: '2026-12-20' })
    await saveTask(a.db, { ...task, title: 'Outro' })
    expect(await listTasks(a.db)).toEqual([{ ...task, completedOn: '2026-12-20' }])
  })

  it('lista por hora de criação e apaga uma tarefa', async () => {
    const late = makeTask({ createdAt: '2026-12-20T12:00:00.000Z' })
    const early = makeTask({ createdAt: '2026-12-20T08:00:00.000Z' })
    await saveTask(a.db, late)
    await saveTask(a.db, early)

    expect((await listTasks(a.db)).map((t) => t.id)).toEqual([early.id, late.id])

    await deleteTask(a.db, early.id)
    expect((await listTasks(a.db)).map((t) => t.id)).toEqual([late.id])
  })
})

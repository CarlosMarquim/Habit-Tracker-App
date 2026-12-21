import type { SupabaseClient } from '@supabase/supabase-js'
import type { Task } from '../domain/tasks'
import { fetchAll } from './fetchAll'
import { taskFromRow, taskPatchToRow, taskToRow } from './mappers'
import type { TaskRow } from './rows'

export async function listTasks(db: SupabaseClient): Promise<Task[]> {
  const rows = await fetchAll<TaskRow>((lo, hi) =>
    db
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(lo, hi),
  )
  return rows.map(taskFromRow)
}

/** Os campos que mudam depois de a tarefa existir. */
export type TaskPatch = Partial<Pick<Task, 'title' | 'due' | 'completedOn'>>

/** Cria a tarefa. Se o id já existe, não faz nada: nem duplica, nem desfaz o que mudou depois. */
export async function saveTask(db: SupabaseClient, task: Task): Promise<void> {
  const { error } = await db.from('tasks').upsert(taskToRow(task), { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw error
}

/** Grava só os campos que vieram. Se a tarefa já foi apagada em outro aparelho, não a traz de volta. */
export async function updateTask(db: SupabaseClient, id: string, patch: TaskPatch): Promise<void> {
  const { error } = await db.from('tasks').update(taskPatchToRow(patch)).eq('id', id)
  if (error) throw error
}

export async function deleteTask(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('tasks').delete().eq('id', id)
  if (error) throw error
}

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Task } from '../domain/tasks'
import { fetchAll } from './fetchAll'
import { taskFromRow, taskToRow } from './mappers'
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

export async function saveTask(db: SupabaseClient, task: Task): Promise<void> {
  const { error } = await db.from('tasks').upsert(taskToRow(task))
  if (error) throw error
}

export async function deleteTask(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('tasks').delete().eq('id', id)
  if (error) throw error
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { profileFromRow } from './mappers'
import type { Profile, Theme } from './records'
import type { ProfileRow } from './rows'

export async function getProfile(db: SupabaseClient): Promise<Profile> {
  const { data, error } = await db.from('profiles').select('*').single()
  if (error) throw error
  return profileFromRow(data as ProfileRow)
}

export async function updateProfile(
  db: SupabaseClient,
  changes: { name?: string | null; theme?: Theme },
): Promise<void> {
  const { data: current, error: readError } = await db.from('profiles').select('id').single()
  if (readError) throw readError
  const { error } = await db.from('profiles').update(changes).eq('id', current.id)
  if (error) throw error
}

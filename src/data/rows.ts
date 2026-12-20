// Linhas como o PostgREST entrega (snake_case), uma interface por tabela.
// `user_id` é opcional: o banco preenche sozinho (default auth.uid()).

export interface ProfileRow {
  id: string
  name: string | null
  theme: 'system' | 'dark' | 'light'
  created_at?: string
}

export interface HabitRow {
  id: string
  user_id?: string
  name: string
  icon: string
  color: string
  target_text: string | null
  position: number
  periods: { start: string; end: string | null }[]
  created_at?: string
}

export interface HabitLogRow {
  habit_id: string
  date: string
  done: boolean
  user_id?: string
}

export interface BlockTypeRow {
  id: string
  user_id?: string
  name: string
  color: string
}

export interface BaseBlockRow {
  id: string
  user_id?: string
  weekday: number
  start_time: string
  end_time: string
  type_id: string
  detail: string | null
}

export interface WeekBlockRow {
  id: string
  user_id?: string
  week_start: string
  date: string
  start_time: string
  end_time: string
  type_id: string
  detail: string | null
  done: boolean
  actual_minutes: number | null
  origin: 'base' | 'adhoc'
}

export interface GoalRow {
  id: string
  user_id?: string
  layer: 'year' | 'month' | 'week'
  period: string
  title: string
  kind: 'check' | 'number'
  target: number | null
  unit: string | null
  manual_progress: number
  done: boolean
  parent_id: string | null
  auto_mode: 'hours' | 'times' | null
}

export interface TaskRow {
  id: string
  user_id?: string
  title: string
  due: string | null
  created_at: string
  completed_on: string | null
}

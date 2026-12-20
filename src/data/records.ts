import type { Habit } from '../domain/habits'

export type Theme = 'system' | 'dark' | 'light'

export interface Profile { id: string; name: string | null; theme: Theme }

export interface HabitRecord extends Habit {
  name: string
  icon: string
  color: string
  targetText: string | null
  position: number
}

export interface BlockType { id: string; name: string; color: string }

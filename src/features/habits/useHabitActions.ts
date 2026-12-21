import { useQuery } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToday } from '../../app/useToday'
import { deleteHabit, saveHabits } from '../../data/habits'
import { habitsQuery } from '../../data/queries'
import type { HabitRecord } from '../../data/records'
import { supabase } from '../../data/supabase'
import { archiveHabit, unarchiveHabit } from '../../domain/habits'
import { newId } from '../../lib/id'
import type { IconName } from '../../ui/Icon'

export interface HabitSuggestion {
  name: string
  icon: IconName
  targetText: string | null
}

/** As sugestões da tela vazia (HabitosVazio): um toque cria o hábito. */
export const HABIT_SUGGESTIONS: HabitSuggestion[] = [
  { name: 'Ler', icon: 'livro', targetText: null },
  { name: 'Rezar', icon: 'vela', targetText: null },
  { name: 'Treinar', icon: 'halter', targetText: null },
  { name: 'Dieta limpa', icon: 'prato', targetText: null },
  { name: 'Estudar um pouco', icon: 'pena', targetText: null },
]

/** Todas as gravações que mudam a lista de hábitos usam o mesmo escopo: saem em ordem e se desfazem juntas. */
const SCOPE = 'habits'
const KEYS = [['habits']]

/** A mesma ordem do banco: posição e, no empate, id. */
function inOrder(habits: HabitRecord[]): HabitRecord[] {
  return [...habits].sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

export interface HabitActions {
  /** Cria no fim da ordem, começando hoje. Falha: o aviso aparece e o hábito some de novo. */
  create(items: HabitSuggestion[]): Promise<void>
  update(habit: HabitRecord): void
  archive(habit: HabitRecord): void
  unarchive(habit: HabitRecord): void
  /** Só no dia da criação; quem decide isso é `canDeleteHabit`. */
  remove(habit: HabitRecord): void
  /** Os ativos, na ordem nova, e depois os arquivados: posições 1, 2, 3... sem repetir. */
  reorder(activeIds: string[]): void
}

export function useHabitActions(): HabitActions {
  const today = useToday()
  const habits = useQuery(habitsQuery(supabase)).data ?? []

  // Criar, editar, arquivar, desarquivar e reordenar são o mesmo upsert, por id.
  const save = useOptimistic<HabitRecord[]>({
    scope: SCOPE,
    mutate: (records) => saveHabits(supabase, records),
    apply: (queryClient, records) =>
      queryClient.setQueryData<HabitRecord[]>(['habits'], (list) => {
        if (!list) return list
        const ids = new Set(records.map((record) => record.id))
        return inOrder([...list.filter((habit) => !ids.has(habit.id)), ...records])
      }),
    keys: KEYS,
  })

  const erase = useOptimistic<string>({
    scope: SCOPE,
    mutate: (id) => deleteHabit(supabase, id),
    apply: (queryClient, id) =>
      queryClient.setQueryData<HabitRecord[]>(['habits'], (list) => list?.filter((habit) => habit.id !== id)),
    keys: KEYS,
  })

  return {
    async create(items) {
      const last = habits.reduce((max, habit) => Math.max(max, habit.position), 0)
      const records: HabitRecord[] = items.map((item, i) => ({
        id: newId(),
        name: item.name,
        icon: item.icon,
        color: 'accent',
        targetText: item.targetText,
        position: last + i + 1,
        periods: [{ start: today, end: null }],
      }))
      try {
        await save.runAsync(records)
      } catch {
        // o aviso e o desfazer já foram feitos por useOptimistic
      }
    },
    update: (habit) => save.run([habit]),
    archive: (habit) => save.run([archiveHabit(habit, today) as HabitRecord]),
    unarchive: (habit) => save.run([unarchiveHabit(habit, today) as HabitRecord]),
    remove: (habit) => erase.run(habit.id),
    reorder(activeIds) {
      const listed = new Set(activeIds)
      const active = activeIds.flatMap((id) => habits.find((habit) => habit.id === id) ?? [])
      const rest = habits.filter((habit) => !listed.has(habit.id))
      save.run([...active, ...rest].map((habit, i) => ({ ...habit, position: i + 1 })))
    },
  }
}

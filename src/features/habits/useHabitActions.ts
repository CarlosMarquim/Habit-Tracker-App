import { useQuery } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { useToday } from '../../app/useToday'
import { deleteHabit, HabitGoneError, reorderHabits, saveHabits, updateHabit, type HabitPatch } from '../../data/habits'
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

/** Com `id`, gravar de novo depois de uma resposta perdida não cria outro hábito. */
export interface NewHabit extends HabitSuggestion {
  id?: string
}

export interface HabitActions {
  /** Cria no fim da ordem, começando hoje. `false`: não gravou (o aviso já apareceu e o hábito some de novo). */
  create(items: NewHabit[]): Promise<boolean>
  /** Muda só os campos de `patch`. `false`: não gravou. */
  update(id: string, patch: HabitPatch): Promise<boolean>
  archive(habit: HabitRecord): void
  unarchive(habit: HabitRecord): void
  /** Só no dia da criação; quem decide isso é `canDeleteHabit`. */
  remove(habit: Pick<HabitRecord, 'id'>): void
  /** Os ativos na ordem nova; os outros ficam depois, como estão. Grava só as posições. */
  reorder(activeIds: string[]): void
}

interface Patch {
  id: string
  patch: HabitPatch
}

export function useHabitActions(): HabitActions {
  const today = useToday()
  const toast = useToast()
  const habits = useQuery(habitsQuery(supabase)).data ?? []

  // Cada gravação leva só o que ela mesma muda: assim, uma que falha e é desfeita não carrega
  // nada de outra (o nome que falhou, posições antigas) e nenhuma regrava a linha inteira.
  const add = useOptimistic<HabitRecord[]>({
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

  const change = useOptimistic<Patch>({
    scope: SCOPE,
    mutate: ({ id, patch }) => updateHabit(supabase, id, patch),
    apply: (queryClient, { id, patch }) =>
      queryClient.setQueryData<HabitRecord[]>(['habits'], (list) =>
        list?.map((habit) => (habit.id === id ? { ...habit, ...patch } : habit)),
      ),
    keys: KEYS,
    explained: (error) => error instanceof HabitGoneError,
  })

  const order = useOptimistic<string[]>({
    scope: SCOPE,
    mutate: (ids) => reorderHabits(supabase, ids),
    apply: (queryClient, ids) =>
      queryClient.setQueryData<HabitRecord[]>(['habits'], (list) => {
        if (!list) return list
        const listed = new Set(ids)
        const first = ids.flatMap((id) => list.find((habit) => habit.id === id) ?? [])
        const rest = list.filter((habit) => !listed.has(habit.id))
        return [...first, ...rest].map((habit, i) => (habit.position === i + 1 ? habit : { ...habit, position: i + 1 }))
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

  /** O aviso de erro e o desfazer já foram feitos por useOptimistic; aqui só se diz se gravou. */
  async function settled(write: Promise<void>): Promise<boolean> {
    try {
      await write
      return true
    } catch (error) {
      // o aviso geral não sai para este erro: ele é explicado aqui
      if (error instanceof HabitGoneError) toast.show({ message: error.message, icon: 'fechar' })
      return false
    }
  }

  return {
    create(items) {
      const last = habits.reduce((max, habit) => Math.max(max, habit.position), 0)
      const records: HabitRecord[] = items.map((item, i) => ({
        id: item.id ?? newId(),
        name: item.name,
        icon: item.icon,
        color: 'accent',
        targetText: item.targetText,
        position: last + i + 1,
        periods: [{ start: today, end: null }],
      }))
      return settled(add.runAsync(records))
    },
    update: (id, patch) => settled(change.runAsync({ id, patch })),
    archive: (habit) => void settled(change.runAsync({ id: habit.id, patch: { periods: archiveHabit(habit, today).periods } })),
    unarchive: (habit) => void settled(change.runAsync({ id: habit.id, patch: { periods: unarchiveHabit(habit, today).periods } })),
    remove: (habit) => erase.run(habit.id),
    reorder: (activeIds) => order.run(activeIds),
  }
}

import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useOptimistic } from '../../app/useOptimistic'
import { useToday } from '../../app/useToday'
import { setHabitDone } from '../../data/habits'
import { doneQuery, habitsQuery } from '../../data/queries'
import type { HabitRecord } from '../../data/records'
import { supabase } from '../../data/supabase'
import type { CalendarDate } from '../../domain/dates'
import { canToggleHabit, firstDay, isActiveOn, type DoneIndex } from '../../domain/habits'
import { computeStreak, type StreakResult } from '../../domain/streak'

const NO_HABITS: HabitRecord[] = []
const NOTHING_DONE: DoneIndex = new Map()

/** Hábitos, marcações desde o primeiro dia e o fogo calculado com eles. */
export function useHabits(): {
  queries: UseQueryResult[]
  habits: HabitRecord[]
  active: HabitRecord[]
  archived: HabitRecord[]
  done: DoneIndex
  streak: StreakResult
  today: CalendarDate
} {
  const today = useToday()
  // A entrada do app já tentou: com erro, a tela mostra "Tentar de novo" na hora, sem outra rodada.
  const habitsResult = useQuery({ ...habitsQuery(supabase), retryOnMount: false })
  const habits = habitsResult.data ?? NO_HABITS
  const first = firstDay(habits)
  const doneResult = useQuery({
    ...doneQuery(supabase, first ?? today),
    enabled: first !== null,
    // O primeiro dia pode mudar (hábito mais antigo, ou hábitos relidos de outro aparelho): as marcações que já temos seguem na tela enquanto relê.
    placeholderData: keepPreviousData,
  })
  const done = doneResult.data ?? NOTHING_DONE
  const streak = useMemo(() => computeStreak(habits, done, today), [habits, done, today])

  return {
    queries: [habitsResult, doneResult],
    habits,
    active: habits.filter((habit) => isActiveOn(habit, today)),
    archived: habits.filter((habit) => !isActiveOn(habit, today)),
    done,
    streak,
    today,
  }
}

interface Mark {
  habitId: string
  date: CalendarDate
  done: boolean
}

function withMark(index: DoneIndex, { habitId, date, done }: Mark): DoneIndex {
  const ids = new Set(index.get(date))
  if (done) ids.add(habitId)
  else ids.delete(habitId)
  return new Map(index).set(date, ids)
}

/** Marca ou desmarca na hora. Fora de hoje e ontem, ou com o hábito inativo no dia, não faz nada. */
export function useToggleHabit(): (habit: HabitRecord, date: CalendarDate, done: boolean) => void {
  const today = useToday()
  const { run } = useOptimistic<Mark>({
    scope: 'done',
    mutate: ({ habitId, date, done }) => setHabitDone(supabase, habitId, date, done),
    apply: (queryClient, mark) =>
      queryClient.setQueriesData<DoneIndex>({ queryKey: ['done'] }, (index) => index && withMark(index, mark)),
    keys: [['done']],
  })
  return (habit, date, done) => {
    if (canToggleHabit(habit, date, today)) run({ habitId: habit.id, date, done })
  }
}

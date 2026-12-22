import { onlineManager, type QueryClient } from '@tanstack/react-query'
import { goalsQuery, storedWeekQuery } from '../data/queries'
import { supabase } from '../data/supabase'
import { addDays, weekStart, type CalendarDate } from '../domain/dates'

/**
 * Com internet, lê antes a semana que vem e as metas dela, para a segunda-feira abrir sem rede. O que
 * ainda está fresco no cache não é lido de novo.
 */
export function prefetchAhead(queryClient: QueryClient, today: CalendarDate): void {
  if (!onlineManager.isOnline()) return
  const next = addDays(weekStart(today), 7)
  void queryClient.prefetchQuery(storedWeekQuery(supabase, next))
  void queryClient.prefetchQuery(goalsQuery(supabase, 'week', next))
}

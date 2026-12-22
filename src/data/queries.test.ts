import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { createQueryClient, doneQuery } from './queries'

vi.mock('./supabase', () => ({ supabase: {} }))

const db = {} as SupabaseClient

describe('consultas', () => {
  it('a chave das marcações não muda na virada do dia', () => {
    expect(doneQuery(db, '2026-12-01').queryKey).toEqual(['done', '2026-12-01'])
  })

  it('o cache dura 7 dias e não relê sozinho ao voltar a internet', () => {
    const { queries } = createQueryClient().getDefaultOptions()
    expect(queries?.gcTime).toBe(7 * 24 * 60 * 60 * 1000)
    expect(queries?.refetchOnReconnect).toBe(false)
  })

  it('as ações offline ficam registradas no client, para as restauradas do aparelho', () => {
    const client = createQueryClient()
    for (const key of [['done', 'habit.mark'], ['agenda', 'week.mark'], ['tasks', 'task.add'], ['tasks', 'task.complete']]) {
      expect(client.getMutationDefaults(key).mutationFn).toBeTypeOf('function')
    }
    expect(client.getMutationDefaults(['tasks']).mutationFn).toBeUndefined() // editar tarefa não é ação offline
  })
})

import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { ToastProvider } from '../app/ToastProvider'

/*
 * Padrão dos testes de tela. `src/data/supabase.ts` cria o cliente ao ser importado e falha sem o
 * `.env.local`, então cada arquivo de teste troca esse módulo e as funções do banco que a tela usa
 * (vi.mock vale só no arquivo em que está escrito; o caminho é relativo ao teste):
 *
 *   vi.mock('../../data/supabase', () => ({ supabase: {} }))
 *   vi.mock('../../data/tasks', async (original) => ({
 *     ...(await original<typeof import('../../data/tasks')>()),
 *     createTask: vi.fn(),
 *   }))
 *
 * Os dados da tela entram por `seed`, com a mesma chave das consultas de `src/data/queries.ts`.
 */
export function renderApp(
  ui: ReactElement,
  { route = '/', seed = [], retry = false }: { route?: string | { pathname: string; state: unknown }; seed?: [QueryKey, unknown][]; retry?: number | false } = {},
): RenderResult & { queryClient: QueryClient } {
  const queryClient = new QueryClient({
    // `retry`: como no app, mas sem esperar entre as tentativas
    defaultOptions: { queries: { retry, retryDelay: 1, staleTime: Infinity, gcTime: Infinity } },
  })
  for (const [key, data] of seed) queryClient.setQueryData(key, data)
  const result = render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <ToastProvider>{children}</ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>
    ),
  })
  return { ...result, queryClient }
}

// @vitest-environment jsdom
import type { Session } from '@supabase/supabase-js'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { useSession } from './auth/useSession'
import { updateProfile } from './data/profile'
import { habito, seedHabitos } from './test/habitData'
import { renderApp } from './test/render'

vi.mock('./data/supabase', () => ({ supabase: {} }))
vi.mock('./auth/useSession', () => ({ useSession: vi.fn() }))
vi.mock('./data/profile', () => ({
  getProfile: vi.fn(async () => ({ id: 'u1', name: 'Ana', theme: 'system' })),
  updateProfile: vi.fn(),
}))

const base = { offline: false, failed: false, retry: vi.fn() }
const logado = { ...base, session: { user: { id: 'u1' } } as Session, loading: false }

const seed = seedHabitos([habito('ler', 'Ler', '2026-12-01')], new Map(), '2026-12-21')

beforeEach(() => {
  vi.mocked(updateProfile).mockReset()
})

it('enquanto lê a sessão não mostra nem o login nem as abas', () => {
  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: true })
  renderApp(<App />)
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('quando não dá para ler a sessão, avisa e deixa tentar de novo', async () => {
  const retry = vi.fn()
  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: false, failed: true, retry })
  renderApp(<App />)
  expect(screen.getByText('Não foi possível abrir sua conta.')).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
  expect(retry).toHaveBeenCalledOnce()
})

it('sem sessão mostra o login', () => {
  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: false })
  renderApp(<App />, { route: '/metas' })
  expect(screen.getByRole('textbox', { name: 'Seu e-mail' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('com sessão mostra a área do endereço', () => {
  vi.mocked(useSession).mockReturnValue(logado)
  renderApp(<App />, { route: '/metas', seed })
  expect(screen.getByRole('heading', { level: 1, name: 'Metas' })).toBeInTheDocument()
})

it('quem entra depois de outra pessoa sair começa em Hoje, não na tela onde ela estava', async () => {
  vi.mocked(useSession).mockReturnValue(logado)
  const { rerender } = renderApp(<App />, { route: '/ajustes', seed })
  expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeInTheDocument()
  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: false })
  rerender(<App />)
  vi.mocked(useSession).mockReturnValue({ ...base, session: { user: { id: 'u2' } } as Session, loading: false })
  rerender(<App />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Hoje' })).toBeInTheDocument()
})

it('depois de sair, uma gravação que falha tarde não mostra aviso no login', async () => {
  let falhar!: () => void
  vi.mocked(updateProfile).mockReturnValue(new Promise((_, reject) => (falhar = () => reject(new Error('sem rede')))))
  vi.mocked(useSession).mockReturnValue(logado)
  const { rerender, queryClient } = renderApp(<App />, { route: '/ajustes', seed })
  await userEvent.click(screen.getByRole('radio', { name: 'Claro' }))
  await waitFor(() => expect(updateProfile).toHaveBeenCalled())

  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: false })
  queryClient.clear()
  rerender(<App />)
  await act(async () => {
    falhar()
    await new Promise((resolve) => setTimeout(resolve, 5))
  })
  expect(screen.getByRole('textbox', { name: 'Seu e-mail' })).toBeInTheDocument()
  expect(screen.queryByRole('status')).toBeNull()
})

it('um aviso que já estava na tela some ao sair', async () => {
  vi.mocked(updateProfile).mockRejectedValue(new Error('sem rede'))
  vi.mocked(useSession).mockReturnValue(logado)
  const { rerender } = renderApp(<App />, { route: '/ajustes', seed })
  await userEvent.click(screen.getByRole('radio', { name: 'Claro' }))
  expect(await screen.findByRole('status')).toBeInTheDocument()
  vi.mocked(useSession).mockReturnValue({ ...base, session: null, loading: false })
  rerender(<App />)
  expect(screen.queryByRole('status')).toBeNull()
})

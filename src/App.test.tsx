// @vitest-environment jsdom
import type { Session } from '@supabase/supabase-js'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { signOut } from './auth/auth'
import { useSession } from './auth/useSession'
import { renderApp } from './test/render'

vi.mock('./data/supabase', () => ({ supabase: {} }))
vi.mock('./auth/useSession', () => ({ useSession: vi.fn() }))
vi.mock('./auth/auth', async (original) => ({
  ...(await original<typeof import('./auth/auth')>()),
  signOut: vi.fn(),
}))

const logado = { session: { user: { id: 'u1' } } as Session, loading: false }

beforeEach(() => {
  vi.mocked(signOut).mockReset()
})

it('enquanto lê a sessão não mostra nem o login nem as abas', () => {
  vi.mocked(useSession).mockReturnValue({ session: null, loading: true })
  renderApp(<App />)
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('sem sessão mostra o login', () => {
  vi.mocked(useSession).mockReturnValue({ session: null, loading: false })
  renderApp(<App />, { route: '/metas' })
  expect(screen.getByRole('textbox', { name: 'Seu e-mail' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('com sessão mostra a área do endereço', () => {
  vi.mocked(useSession).mockReturnValue(logado)
  renderApp(<App />, { route: '/metas' })
  expect(screen.getByRole('heading', { level: 1, name: 'Metas' })).toBeInTheDocument()
})

it('dá para sair da conta em Ajustes; se falhar, avisa', async () => {
  vi.mocked(useSession).mockReturnValue(logado)
  vi.mocked(signOut).mockRejectedValue(new Error('sem rede'))
  renderApp(<App />, { route: '/ajustes' })
  await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
  expect(signOut).toHaveBeenCalledTimes(1)
  expect(await screen.findByRole('status')).toHaveTextContent('Não foi possível sair. Tente de novo.')
})

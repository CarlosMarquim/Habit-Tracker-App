// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { sendLoginCode, signInWithGoogle, verifyLoginCode } from '../../auth/auth'
import { renderApp } from '../../test/render'
import { LoginScreen } from './LoginScreen'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../auth/auth', async (original) => ({
  ...(await original<typeof import('../../auth/auth')>()),
  sendLoginCode: vi.fn(),
  verifyLoginCode: vi.fn(),
  signInWithGoogle: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(sendLoginCode).mockReset().mockResolvedValue()
  vi.mocked(verifyLoginCode).mockReset().mockResolvedValue()
  vi.mocked(signInWithGoogle).mockReset().mockResolvedValue()
})

const campoEmail = () => screen.getByRole('textbox', { name: 'Seu e-mail' })
const campoCodigo = () => screen.findByRole('textbox', { name: 'Código de 6 dígitos' })

async function irParaCodigo() {
  const user = userEvent.setup()
  renderApp(<LoginScreen />)
  await user.type(campoEmail(), ' ana@exemplo.com ')
  await user.click(screen.getByRole('button', { name: 'Enviar código' }))
  return { user, codigo: await campoCodigo() }
}

it('e-mail inválido mostra "E-mail inválido." e não chama o banco', async () => {
  const user = userEvent.setup()
  renderApp(<LoginScreen />)
  await user.type(campoEmail(), 'ana@')
  await user.click(screen.getByRole('button', { name: 'Enviar código' }))
  expect(screen.getByRole('alert')).toHaveTextContent('E-mail inválido.')
  expect(sendLoginCode).not.toHaveBeenCalled()
})

it('depois de enviar, pede o código; 6 dígitos entram sozinhos', async () => {
  const { user, codigo } = await irParaCodigo()
  expect(sendLoginCode).toHaveBeenCalledWith(expect.anything(), 'ana@exemplo.com')
  expect(screen.getByText('Digite o código de 6 dígitos que chegou no seu e-mail')).toBeInTheDocument()
  await user.type(codigo, '48291')
  expect(verifyLoginCode).not.toHaveBeenCalled()
  await user.type(codigo, '3')
  expect(verifyLoginCode).toHaveBeenCalledTimes(1)
  expect(verifyLoginCode).toHaveBeenCalledWith(expect.anything(), 'ana@exemplo.com', '482913')
})

it('código recusado mostra "Código errado ou vencido. Peça outro."', async () => {
  vi.mocked(verifyLoginCode).mockRejectedValue(new Error('recusado'))
  const { user, codigo } = await irParaCodigo()
  await user.type(codigo, '482913')
  expect(await screen.findByRole('alert')).toHaveTextContent('Código errado ou vencido. Peça outro.')
  // o foco volta ao campo para corrigir, e mexer no código tira o aviso
  await waitFor(() => expect(codigo).toHaveFocus())
  await user.keyboard('{Backspace}')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('"Entrar" com código incompleto mostra "O código tem 6 dígitos."', async () => {
  const { user, codigo } = await irParaCodigo()
  await user.type(codigo, '482')
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(screen.getByRole('alert')).toHaveTextContent('O código tem 6 dígitos.')
  expect(verifyLoginCode).not.toHaveBeenCalled()
})

it('"Usar outro e-mail" volta com o e-mail preenchido e o código vazio', async () => {
  const { user, codigo } = await irParaCodigo()
  await user.type(codigo, '482')
  await user.click(screen.getByRole('button', { name: 'Usar outro e-mail' }))
  expect((campoEmail() as HTMLInputElement).value.trim()).toBe('ana@exemplo.com')
  await user.click(screen.getByRole('button', { name: 'Enviar código' }))
  expect(await campoCodigo()).toHaveValue('')
})

it('falha no envio avisa e continua no e-mail', async () => {
  vi.mocked(sendLoginCode).mockRejectedValue(new Error('limite'))
  const user = userEvent.setup()
  renderApp(<LoginScreen />)
  await user.type(campoEmail(), 'ana@exemplo.com')
  await user.click(screen.getByRole('button', { name: 'Enviar código' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Não foi possível enviar o código. Tente de novo em instantes.',
  )
  expect(campoEmail()).toHaveValue('ana@exemplo.com')
})

it('falha no Google avisa', async () => {
  vi.mocked(signInWithGoogle).mockRejectedValue(new Error('bloqueado'))
  renderApp(<LoginScreen />)
  await userEvent.click(screen.getByRole('button', { name: 'Entrar com o Google' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar com o Google. Tente de novo.')
})

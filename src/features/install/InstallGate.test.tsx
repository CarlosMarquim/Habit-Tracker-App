// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { clearFlag, readFlag, INSTALL_SKIPPED } from '../../lib/storage'
import { InstallGate } from './InstallGate'
import { installPrompt, type BeforeInstallPromptEvent } from './installPrompt'
import { isInstalled, platform } from './platform'

vi.mock('./platform', () => ({ platform: vi.fn(), isInstalled: vi.fn() }))
vi.mock('./installPrompt', () => ({ installPrompt: vi.fn(), clearInstallPrompt: vi.fn(), subscribeInstallPrompt: () => () => {} }))

beforeEach(() => {
  clearFlag(INSTALL_SKIPPED)
  vi.mocked(platform).mockReset().mockReturnValue('desktop')
  vi.mocked(isInstalled).mockReset().mockReturnValue(false)
  vi.mocked(installPrompt).mockReset().mockReturnValue(null)
})

const gate = () => render(<InstallGate><p>Tela de login</p></InstallGate>)

it('no computador vai direto ao login', () => {
  gate()
  expect(screen.getByText('Tela de login')).toBeTruthy()
})

it('instalado não mostra a tela de instalação', () => {
  vi.mocked(platform).mockReturnValue('iphone')
  vi.mocked(isInstalled).mockReturnValue(true)
  gate()
  expect(screen.getByText('Tela de login')).toBeTruthy()
})

it('iPhone mostra os passos e Continuar no navegador lembra e vai ao login', async () => {
  vi.mocked(platform).mockReturnValue('iphone')
  gate()
  expect(screen.getByText('2. Adicionar à Tela de Início')).toBeTruthy()
  expect(screen.queryByText('Tela de login')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Continuar no navegador' }))
  expect(screen.getByText('Tela de login')).toBeTruthy()
  expect(readFlag(INSTALL_SKIPPED)).toBe(true)
})

it('com a marca de pulado vai direto ao login', () => {
  vi.mocked(platform).mockReturnValue('android')
  localStorage.setItem(INSTALL_SKIPPED, '1')
  gate()
  expect(screen.getByText('Tela de login')).toBeTruthy()
})

it('Android sem o botão do navegador explica pelo menu', () => {
  vi.mocked(platform).mockReturnValue('android')
  gate()
  expect(screen.getByText('No menu do navegador (⋮), toque em Instalar app.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull()
})

function fakePrompt(outcome: 'accepted' | 'dismissed') {
  return { prompt: vi.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome }) } as unknown as BeforeInstallPromptEvent & { prompt: ReturnType<typeof vi.fn> }
}

it('Android: Instalar aceito mostra o login', async () => {
  vi.mocked(platform).mockReturnValue('android')
  const event = fakePrompt('accepted')
  vi.mocked(installPrompt).mockReturnValue(event)
  gate()
  await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
  expect(event.prompt).toHaveBeenCalled()
  expect(await screen.findByText('Tela de login')).toBeTruthy()
})

it('Android: Instalar recusado fica na tela, com Continuar no navegador', async () => {
  vi.mocked(platform).mockReturnValue('android')
  vi.mocked(installPrompt).mockReturnValue(fakePrompt('dismissed'))
  gate()
  await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
  expect(screen.queryByText('Tela de login')).toBeNull()
  expect(screen.getByRole('button', { name: 'Continuar no navegador' })).toBeTruthy()
})

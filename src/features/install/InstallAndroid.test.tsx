// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { InstallAndroid } from './InstallAndroid'
import { clearInstallPrompt, listenInstallPrompt } from './installPrompt'

beforeEach(() => {
  clearInstallPrompt()
  listenInstallPrompt()
})

function offerInstall(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

it('o botão Instalar aparece quando o navegador oferece depois da primeira tela', async () => {
  const onInstalled = vi.fn()
  render(<InstallAndroid onInstalled={onInstalled} onContinue={() => {}} />)
  expect(screen.getByText('No menu do navegador (⋮), toque em Instalar app.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull()

  const event = offerInstall()
  expect(event.defaultPrevented).toBe(true)
  expect(screen.queryByText('No menu do navegador (⋮), toque em Instalar app.')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
  expect(event.prompt).toHaveBeenCalled()
  expect(onInstalled).toHaveBeenCalled()
})

it('depois de recusar, o convite some e a tela volta a explicar pelo menu', async () => {
  render(<InstallAndroid onInstalled={() => {}} onContinue={() => {}} />)
  offerInstall('dismissed')
  await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
  expect(screen.getByText('No menu do navegador (⋮), toque em Instalar app.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continuar no navegador' })).toBeTruthy()
})

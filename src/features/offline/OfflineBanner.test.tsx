// @vitest-environment jsdom
import { onlineManager, useMutation } from '@tanstack/react-query'
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { renderApp } from '../../test/render'
import { NeedsInternet } from './NeedsInternet'
import { OfflineBanner } from './OfflineBanner'

afterEach(() => {
  cleanup()
  act(() => onlineManager.setOnline(true))
})

/** Enfileira `count` ações como as do app: com `meta.offline`, esperando a rede. */
function Queue({ count }: { count: number }) {
  const { mutate } = useMutation({ mutationKey: ['done', 'habit.mark'], meta: { offline: 'habit.mark' }, mutationFn: () => new Promise<void>(() => {}) })
  return <button onClick={() => Array.from({ length: count }).forEach(() => mutate())}>enfileirar</button>
}

async function enqueue() {
  await act(async () => screen.getByRole('button', { name: 'enfileirar' }).click())
}

it('sem internet e sem ações na fila, só diz que está sem conexão', () => {
  onlineManager.setOnline(false)
  renderApp(<OfflineBanner />)
  expect(screen.getByRole('status')).toHaveTextContent(/^Sem conexão$/)
})

it('sem internet, mostra quantas ações esperam', async () => {
  onlineManager.setOnline(false)
  renderApp(<><OfflineBanner /><Queue count={2} /></>)
  await enqueue()
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sem conexão · 2 ações esperando para enviar'))
})

it('com uma ação, fala no singular', async () => {
  onlineManager.setOnline(false)
  renderApp(<><OfflineBanner /><Queue count={1} /></>)
  await enqueue()
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sem conexão · 1 ação esperando para enviar'))
})

it('com internet, não mostra nada', () => {
  renderApp(<OfflineBanner />)
  expect(screen.queryByRole('status')).toBeNull()
})

it('NeedsInternet só aparece sem internet', async () => {
  const { unmount } = renderApp(<NeedsInternet text="Para editar as metas, conecte-se à internet." />)
  expect(screen.queryByRole('alert')).toBeNull()
  unmount()
  onlineManager.setOnline(false)
  renderApp(<NeedsInternet text="Para editar as metas, conecte-se à internet." />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar as metas, conecte-se à internet.')
})

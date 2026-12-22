import { expect, test, type Page } from '@playwright/test'
import { createTestUser, deleteTestUsers, type TestUser } from '../src/data/integration-helpers.ts'
import { authStorageKey } from '../src/auth/storedSession.ts'
import { openAs, skipFirstUse } from './session.ts'
import { todayDate, writeTo } from './writes.ts'

// Cada teste cria a própria conta e a apaga no fim, mesmo quando falha.
let user: TestUser | undefined

test.beforeEach(async () => {
  user = await createTestUser()
})

test.afterEach(async () => {
  const created = user
  user = undefined
  await deleteTestUsers(created)
})

function me(): TestUser {
  if (!user) throw new Error('Sem usuário de teste')
  return user
}

test('sem internet, marca e anota; com a rede de volta, tudo chega ao banco', async ({ page, context }) => {
  const { error } = await me().db.from('habits').insert({
    id: crypto.randomUUID(),
    name: 'Ler',
    icon: 'livro',
    color: 'accent',
    target_text: null,
    position: 1,
    periods: [{ start: todayDate(), end: null }],
  })
  expect(error).toBeNull()

  await openAs(page, me())
  await skipFirstUse(page, me())
  await page.goto('/')
  const ler = page.getByRole('checkbox', { name: /^Ler:/ })
  await expect(ler).not.toBeChecked()

  await context.setOffline(true)
  await ler.click()
  await expect(ler).toBeChecked()
  await page.getByRole('button', { name: 'Anotar tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Ler capítulo 3')
  await sheet.getByRole('button', { name: 'Anotar tarefa' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: 'Sem conexão · 2 ações esperando para enviar' })).toBeVisible()

  const habitSaved = writeTo(page, 'habit_logs', ['POST'], (row) => row.done === true && row.date === todayDate())
  const taskSaved = writeTo(page, 'tasks', ['POST'], (row) => row.title === 'Ler capítulo 3')
  await context.setOffline(false)
  await habitSaved
  await taskSaved
  await expect(page.getByText('Sem conexão')).toBeHidden()

  // No banco, lido como a própria pessoa, as duas estão lá.
  await expect
    .poll(async () => (await me().db.from('habit_logs').select('date, done').eq('done', true)).data)
    .toEqual([{ date: todayDate(), done: true }])
  await expect
    .poll(async () => (await me().db.from('tasks').select('title')).data)
    .toEqual([{ title: 'Ler capítulo 3' }])

  await page.reload()
  await expect(page.getByRole('checkbox', { name: /^Ler:/ })).toBeChecked()
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Tarefas' }).click()
  await expect(page.getByRole('checkbox', { name: 'Ler capítulo 3: concluir' })).toBeVisible()
})

// Os testes @pwa rodam só no projeto `pwa` (build + preview), onde há service worker para abrir a página sem rede.

/** Espera o service worker assumir a página: só então ela recarrega sem rede. */
async function waitForServiceWorker(page: Page): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 })
}

test('reabre sem internet com os dados e a fila @pwa', async ({ page, context }) => {
  const { error } = await me().db.from('habits').insert({
    id: crypto.randomUUID(),
    name: 'Ler',
    icon: 'livro',
    color: 'accent',
    target_text: null,
    position: 1,
    periods: [{ start: todayDate(), end: null }],
  })
  expect(error).toBeNull()

  await openAs(page, me())
  await skipFirstUse(page, me())
  await page.goto('/')
  await expect(page.getByRole('checkbox', { name: /^Ler:/ })).not.toBeChecked()
  await waitForServiceWorker(page)

  // Sem rede e recarregando: a página vem do service worker e os hábitos, do cache guardado.
  await context.setOffline(true)
  await page.reload()
  const ler = page.getByRole('checkbox', { name: /^Ler:/ })
  await expect(ler).not.toBeChecked()

  await ler.click()
  await expect(ler).toBeChecked()
  await expect(page.getByRole('status').filter({ hasText: 'Sem conexão · 1 ação esperando para enviar' })).toBeVisible()

  // Recarregar ainda sem rede: a marca e a fila continuam.
  await page.reload()
  await expect(page.getByRole('checkbox', { name: /^Ler:/ })).toBeChecked()
  await expect(page.getByRole('status').filter({ hasText: 'Sem conexão · 1 ação esperando para enviar' })).toBeVisible()

  const saved = writeTo(page, 'habit_logs', ['POST'], (row) => row.done === true && row.date === todayDate())
  await context.setOffline(false)
  await saved
  await expect(page.getByText('Sem conexão')).toBeHidden()
  await expect
    .poll(async () => (await me().db.from('habit_logs').select('date, done').eq('done', true)).data)
    .toEqual([{ date: todayDate(), done: true }])
})

test('com a sessão vencida e sem rede, continua na conta @pwa', async ({ page, context }) => {
  const url = process.env.VITE_SUPABASE_URL
  if (!url) throw new Error('Faltou VITE_SUPABASE_URL no .env.local')
  const { data } = await me().db.auth.getSession()
  if (!data.session) throw new Error('O usuário de teste está sem sessão')
  const expired = { ...data.session, expires_at: Math.floor(Date.now() / 1000) - 3600 }

  await openAs(page, me())
  await skipFirstUse(page, me())
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  await waitForServiceWorker(page)

  // Troca a sessão guardada por uma vencida e fica sem rede.
  await page.evaluate(
    ({ key, session }) => window.localStorage.setItem(key, session),
    { key: authStorageKey(url), session: JSON.stringify(expired) },
  )
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Sem conexão' })).toBeVisible()
})

test('sair da conta sem internet e com a sessão vencida leva ao login logo, sem erro @pwa', async ({ page, context }) => {
  const url = process.env.VITE_SUPABASE_URL
  if (!url) throw new Error('Faltou VITE_SUPABASE_URL no .env.local')
  const { data } = await me().db.auth.getSession()
  if (!data.session) throw new Error('O usuário de teste está sem sessão')
  const expired = { ...data.session, expires_at: Math.floor(Date.now() / 1000) - 3600 }

  await openAs(page, me())
  await skipFirstUse(page, me())
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  await waitForServiceWorker(page)
  await page.evaluate(
    ({ key, session }) => window.localStorage.setItem(key, session),
    { key: authStorageKey(url), session: JSON.stringify(expired) },
  )
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: 'Sair da conta' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sair da conta' }).click()
  // O supabase-js segura a saída enquanto tenta renovar o token vencido (~25 s): aqui só cabem poucos segundos.
  await expect(page.getByRole('button', { name: 'Entrar com o Google' })).toBeVisible({ timeout: 5_000 })
  await expect(page.getByRole('alert')).toBeHidden()
  expect(await page.evaluate(() => window.localStorage.getItem('app-cache'))).toBeNull()
})

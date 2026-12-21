import type { Page } from '@playwright/test'
import type { TestUser } from '../src/data/integration-helpers.ts'
import { startedKey } from '../src/features/onboarding/startedKey.ts'

/** A chave em que o supabase-js guarda a sessão: `sb-<projeto>-auth-token`, o projeto vem do endereço. */
function storageKey(): string {
  const url = process.env.VITE_SUPABASE_URL
  if (!url) throw new Error('Faltou VITE_SUPABASE_URL no .env.local')
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
}

/**
 * Põe a sessão do usuário de teste no localStorage da página antes de ela abrir. Ao recarregar, fica a que
 * o app já guardou (ela pode ter sido renovada).
 */
export async function openAs(page: Page, user: TestUser): Promise<void> {
  const { data, error } = await user.db.auth.getSession()
  if (error) throw error
  if (!data.session) throw new Error('O usuário de teste está sem sessão')
  await page.addInitScript(
    ({ key, session }) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, session)
    },
    { key: storageKey(), session: JSON.stringify(data.session) },
  )
}

/** Marca a conta como já passada pelo primeiro uso, como o app faz ao chegar no passo da rotina. */
export async function skipFirstUse(page: Page, user: TestUser): Promise<void> {
  await page.addInitScript((key) => window.localStorage.setItem(key, '1'), startedKey(user.id))
}

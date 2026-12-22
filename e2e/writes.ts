import type { Page } from '@playwright/test'

/** 'YYYY-MM-DD' de hoje, no fuso deste computador (o mesmo do navegador dos testes). */
export function todayDate(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export type Row = Record<string, unknown>

/**
 * Espera dar certo a gravação de uma tabela (nomes de src/data), pelos métodos dados, com uma linha
 * que combine com `match`. Outras gravações em andamento (primeiro uso, cópia da semana) não servem.
 */
export function writeTo(page: Page, table: string, methods: string[], match: (row: Row) => boolean) {
  return page.waitForResponse((r) => {
    const request = r.request()
    if (new URL(r.url()).pathname !== `/rest/v1/${table}` || !methods.includes(request.method()) || !r.ok()) return false
    const body: unknown = request.postDataJSON()
    const rows = (Array.isArray(body) ? body : [body]) as Row[]
    return rows.some(match)
  })
}

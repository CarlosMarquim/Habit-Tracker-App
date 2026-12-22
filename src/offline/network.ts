import { onlineManager } from '@tanstack/react-query'

/** Gravação que exige internet, tentada sem ela: não começa. */
export class OfflineError extends Error {
  constructor() {
    super('Sem conexão. Para salvar isto, conecte-se à internet.')
    this.name = 'OfflineError'
  }
}

/** As mensagens de "não chegou ao servidor" do Chrome, do Safari e do Firefox (e do Node, nos testes). */
const NETWORK_MESSAGE = /Failed to fetch|Load failed|NetworkError|Network request failed|fetch failed/i

/**
 * O pedido não chegou ao servidor. O `fetch` lança `TypeError`; o Supabase devolve a mesma mensagem num
 * objeto de erro sem `code`. Um erro do banco sempre tem `code`.
 */
export function isNetworkError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { message, code } = error as { message?: unknown; code?: unknown }
  return typeof message === 'string' && NETWORK_MESSAGE.test(message) && !code
}

/** As ações offline tentam de novo, sem limite, enquanto o erro for de rede: um Wi-Fi sem internet não perde nada. */
export function retryOffline(_failureCount: number, error: unknown): boolean {
  return isNetworkError(error)
}

/** 1 s, 2 s, 4 s… até 30 s entre as tentativas. */
export function retryDelay(failureCount: number): number {
  return Math.min(1000 * 2 ** failureCount, 30_000)
}

/**
 * O TanStack começa sempre "com internet" e só muda ao ouvir os eventos online/offline. Abrir o app já sem
 * internet (modo avião) não dispara evento nenhum: aqui ele passa a valer o que o navegador diz.
 */
export function syncOnlineState(): void {
  onlineManager.setOnline(navigator.onLine)
}

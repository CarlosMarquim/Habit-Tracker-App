/**
 * Decide se o cache do TanStack Query deve ser esvaziado, para a próxima pessoa nunca ver
 * dados em cache da anterior. `prevUserId` é `undefined` até a primeira leitura da sessão.
 */
export function shouldClearCache(
  prevUserId: string | null | undefined,
  nextUserId: string | null,
  event: string,
): boolean {
  if (event === 'SIGNED_OUT') return true
  return prevUserId !== undefined && prevUserId !== nextUserId
}

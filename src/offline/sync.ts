import { onlineManager, type QueryClient } from '@tanstack/react-query'
import { cacheOwner, forgetDeviceCache, setCacheOwner } from './persist'

/** O quanto a abertura do app espera a fila antes de seguir: com a rede lenta, a tela não fica parada. */
const OPEN_WAIT_MS = 5_000

/**
 * Envia a fila e só depois relê tudo: relida antes, a tela traria do banco os dados sem as ações que ainda
 * não chegaram lá. Com `limit`, para de esperar a fila depois desse tempo (ela continua sendo enviada).
 */
export async function sendThenRefresh(queryClient: QueryClient, limit?: number): Promise<void> {
  const sending = queryClient.resumePausedMutations()
  if (limit === undefined) {
    await sending
  } else {
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([sending, new Promise((resolve) => (timer = setTimeout(resolve, limit)))])
    clearTimeout(timer)
  }
  await queryClient.invalidateQueries()
}

/**
 * Roda quando o cache guardado no aparelho termina de ser restaurado, antes de qualquer consulta: o app
 * espera por ela. Se o cache é de outra pessoa (ou não há ninguém na conta), joga tudo fora sem enviar
 * nada. Senão, com internet, envia a fila e relê.
 */
export async function restoreAndSend(queryClient: QueryClient, getUserId: () => Promise<string | null>): Promise<void> {
  const userId = await getUserId()
  const owner = cacheOwner()
  if (userId === null || (owner !== null && owner !== userId)) {
    queryClient.clear()
    forgetDeviceCache()
    if (userId !== null) setCacheOwner(userId)
    return
  }
  setCacheOwner(userId)
  if (onlineManager.isOnline()) await sendThenRefresh(queryClient, OPEN_WAIT_MS)
}

import { readFlag, setFlag } from '../../lib/storage'
import { startedKey } from './startedKey'

/** Se o aparelho não deixar guardar a marca, ela vale até o app fechar. */
const session = new Set<string>()

/** Esta conta já passou pelo primeiro uso neste aparelho. */
export function hasStarted(userId: string): boolean {
  return session.has(userId) || readFlag(startedKey(userId))
}

export function markStarted(userId: string): void {
  session.add(userId)
  setFlag(startedKey(userId))
}

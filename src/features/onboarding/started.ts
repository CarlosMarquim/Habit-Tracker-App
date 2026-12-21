import { readFlag, setFlag } from '../../lib/storage'

/** Se o aparelho não deixar guardar a marca, ela vale até o app fechar. */
const session = new Set<string>()
const keyOf = (userId: string) => `comecou:${userId}`

/** Esta conta já passou pelo primeiro uso neste aparelho. */
export function hasStarted(userId: string): boolean {
  return session.has(userId) || readFlag(keyOf(userId))
}

export function markStarted(userId: string): void {
  session.add(userId)
  setFlag(keyOf(userId))
}

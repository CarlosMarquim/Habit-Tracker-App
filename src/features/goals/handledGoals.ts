import { useSyncExternalStore } from 'react'
import { stableId } from '../../lib/id'
import { readFlag, setFlag } from '../../lib/storage'

/*
 * As metas pendentes já resolvidas (trazidas ou dispensadas com "Agora não"), por conta, lembradas neste
 * aparelho pelo id da origem: mudar o nome da cópia ou apagá-la não faz o app oferecer de novo.
 */
const keyOf = (userId: string, goalId: string) => `meta-resolvida:${userId}:${goalId}`

/** O que o aparelho não conseguiu guardar vale até o app fechar. */
const session = new Set<string>()
const listeners = new Set<() => void>()
let version = 0

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function markHandled(userId: string, goalIds: string[]): void {
  for (const id of goalIds) {
    const key = keyOf(userId, id)
    setFlag(key)
    if (!readFlag(key)) session.add(key)
  }
  version += 1
  for (const listener of listeners) listener()
}

/** Diz se a meta já foi resolvida; quem usa é redesenhado quando isso muda. */
export function useIsHandled(userId: string | undefined): (goalId: string) => boolean {
  useSyncExternalStore(subscribe, () => version)
  return (goalId) => userId !== undefined && (session.has(keyOf(userId, goalId)) || readFlag(keyOf(userId, goalId)))
}

/**
 * O id da cópia de cada meta em cada período novo, até o app fechar. Fica fora da tela porque ela pode
 * sair no meio: tentar de novo precisa do mesmo id, já que a resposta do banco pode ter se perdido. Ele sai da
 * origem e do período, então outro aparelho que traga a mesma meta chega ao mesmo id e não duplica.
 */
const copyIds = new Map<string, string>()
const copyKey = (goalId: string, period: string) => `${goalId} ${period}`

export function copyIdFor(goalId: string, period: string): string {
  const id = copyIds.get(copyKey(goalId, period)) ?? stableId('carry', goalId, period)
  copyIds.set(copyKey(goalId, period), id)
  return id
}

/** As cópias que este aparelho já tentou criar, pelo id da origem. */
export function knownCopies(goals: { id: string }[], period: string): Map<string, string> {
  return new Map(
    goals.flatMap(({ id }) => {
      const copyId = copyIds.get(copyKey(id, period))
      return copyId === undefined ? [] : [[id, copyId] as const]
    }),
  )
}

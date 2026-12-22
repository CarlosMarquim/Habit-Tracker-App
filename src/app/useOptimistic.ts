import { hashKey, onlineManager, useMutation, useQueryClient, type MutationFunction, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { actionKey, OFFLINE_ACTIONS, sendAction, type OfflineAction, type OfflineVars } from '../offline/actions'
import { isNetworkError, OfflineError, retryDelay, retryOffline } from '../offline/network'
import { useToast } from './useToast'

interface CommonSpec<V> {
  /**
   * Muda o cache na hora, com objetos novos: nunca muta o que já está lá. Pode rodar de novo para a mesma
   * gravação, quando outra da fila falha: ids e datas novos vêm em `vars`, não são criados aqui.
   */
  apply: (qc: QueryClient, vars: V) => void
  /** Erro que a própria tela explica: desfaz do mesmo jeito, mas sem o aviso geral. */
  explained?: (error: unknown) => boolean
  /** Feita pelo app, sem a pessoa pedir: não conta como mudança dela que falta salvar. */
  background?: boolean
}

/** Gravação que exige internet: sem ela, não começa. */
export interface OptimisticSpec<V> extends CommonSpec<V> {
  action?: undefined
  /** Gravações do mesmo escopo saem em ordem. Quem mexe nas mesmas `keys` deve usar o mesmo escopo. */
  scope: string
  mutate: (vars: V) => Promise<void>
  /** Prefixos das consultas afetadas. */
  keys: QueryKey[]
}

/**
 * Ação offline: sem internet, espera na fila e é guardada no aparelho. Escopo, envio e chaves vêm de
 * `OFFLINE_ACTIONS`. Erro de rede é tentado de novo, sem limite, e não desfaz nada.
 */
export interface OfflineSpec<A extends OfflineAction> extends CommonSpec<OfflineVars[A]> {
  action: A
}

const OFFLINE_TOAST = { message: new OfflineError().message, icon: 'semrede' } as const
const NETWORK_TOAST = { message: 'Sem conexão. Tente de novo quando a internet voltar.', icon: 'semrede' } as const
const FAILURE_TOAST = { message: 'Não deu para salvar. Tente de novo.', icon: 'fechar' } as const

/** Só as gravações que a pessoa fez. */
export const madeByPerson = (mutation: { options: { meta?: Record<string, unknown> } }) => !mutation.options.meta?.background

/** Gravações de um escopo, da primeira até não sobrar nenhuma pendente. */
interface Queue {
  /** Prefixos de todas as gravações da fila, que podem vir de telas diferentes. */
  keys: Map<string, QueryKey>
  /** O cache antes da fila; `undefined` onde não havia dado. */
  baseline: Map<string, { key: QueryKey; data: unknown }>
  /** As que não falharam, na ordem. */
  writes: { apply: (qc: QueryClient) => void }[]
}

const queuesByClient = new WeakMap<QueryClient, Map<string, Queue>>()

function queuesOf(qc: QueryClient): Map<string, Queue> {
  const queues = queuesByClient.get(qc) ?? new Map<string, Queue>()
  queuesByClient.set(qc, queues)
  return queues
}

/** Volta ao começo da fila e refaz só o que não falhou: o resultado está certo mesmo se a releitura não responder. */
function rebuild(qc: QueryClient, { baseline, writes }: Queue): void {
  for (const [hash, { key, data }] of baseline) {
    if (data !== undefined) qc.setQueryData(key, data)
    else if (qc.getQueryData(key) !== undefined) qc.getQueryCache().get(hash)?.reset() // foi a fila que criou
  }
  for (const write of writes) write.apply(qc)
}

/** O que fica com a mutação. Não vai para o aparelho: lá só importa `vars`, e a fila é da tela que a criou. */
class QueueEntry {
  readonly queue: Queue
  readonly write: Queue['writes'][number]
  constructor(queue: Queue, write: Queue['writes'][number]) {
    this.queue = queue
    this.write = write
  }
  toJSON(): undefined {
    return undefined
  }
}

/**
 * Gravação que aparece na tela antes de o banco responder. Os avisos ficam nas opções do useMutation
 * (e não no mutate) porque precisam rodar mesmo se o componente já saiu da tela.
 */
export function useOptimistic<A extends OfflineAction>(spec: OfflineSpec<A>): Optimistic<OfflineVars[A]>
export function useOptimistic<V>(spec: OptimisticSpec<V>): Optimistic<V>
export function useOptimistic(spec: OptimisticSpec<unknown> | OfflineSpec<OfflineAction>): Optimistic<unknown> {
  const { action, explained, background = false } = spec
  const apply = spec.apply as (qc: QueryClient, vars: unknown) => void
  const queryClient = useQueryClient()
  const toast = useToast()
  const { scope, keys } = action ? OFFLINE_ACTIONS[action] : spec
  const queues = queuesOf(queryClient)
  // Por prefixo: ações offline e gravações comuns do mesmo escopo estão na mesma fila.
  // A gravação que está começando ou terminando conta como pendente.
  const pendingInScope = () => queryClient.isMutating({ mutationKey: [scope] })

  const mutation = useMutation({
    ...(action
      ? {
          // As mesmas opções que `registerOfflineActions` dá às ações restauradas do aparelho.
          mutationKey: actionKey(action),
          mutationFn: sendAction(action) as MutationFunction<void, unknown>,
          meta: { background, offline: action },
          retry: retryOffline,
          retryDelay,
        }
      : { mutationKey: [scope], mutationFn: spec.mutate, meta: { background } }),
    scope: { id: scope },
    onMutate: (vars: unknown) => {
      // Uma releitura a caminho traria o valor velho por cima. Sem await: o cancelamento já vale nesta linha.
      for (const queryKey of keys) void queryClient.cancelQueries({ queryKey })

      // Sozinha no escopo, começa uma fila: um registro que tenha sobrado é de antes de o cache ser esvaziado.
      let queue = pendingInScope() === 1 ? undefined : queues.get(scope)
      if (!queue) {
        queue = { keys: new Map(), baseline: new Map(), writes: [] }
        queues.set(scope, queue)
      }
      const { baseline } = queue
      const entries = () => keys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }))
      const remember = (key: QueryKey, data: unknown) => {
        const hash = hashKey(key)
        if (!baseline.has(hash)) baseline.set(hash, { key, data })
      }

      for (const queryKey of keys) queue.keys.set(hashKey(queryKey), queryKey)
      for (const [key, data] of entries()) remember(key, data)
      const write = { apply: (qc: QueryClient) => apply(qc, vars) }
      write.apply(queryClient)
      for (const [key] of entries()) remember(key, undefined) // só o que o apply acabou de criar
      queue.writes.push(write)
      return new QueueEntry(queue, write)
    },
    // Só o erro final chega aqui: as novas tentativas de uma ação offline não desfazem nada.
    onError: (error, _vars, context) => {
      // Se o cache foi esvaziado (troca de conta), a fila já não é a atual: não traz de volta dados antigos.
      if (context && queues.get(scope) === context.queue && pendingInScope() > 0) {
        context.queue.writes = context.queue.writes.filter((write) => write !== context.write)
        rebuild(queryClient, context.queue)
      }
      if (!explained?.(error)) toast.show(isNetworkError(error) ? NETWORK_TOAST : FAILURE_TOAST)
    },
    onSettled: (_data, _error, _vars, context) => {
      if (!context || queues.get(scope) !== context.queue || pendingInScope() > 1) return
      queues.delete(scope)
      for (const queryKey of context.queue.keys.values()) void queryClient.invalidateQueries({ queryKey })
    },
  })

  /** Sem internet, a gravação que exige internet nem começa: nada muda na tela. */
  const blocked = () => {
    if (action || onlineManager.isOnline()) return false
    if (!background) toast.show(OFFLINE_TOAST)
    return true
  }

  return {
    run: (vars) => {
      if (!blocked()) mutation.mutate(vars)
    },
    runAsync: (vars) => (blocked() ? Promise.reject(new OfflineError()) : mutation.mutateAsync(vars)),
    pending: mutation.isPending,
  }
}

export interface Optimistic<V> {
  run(vars: V): void
  /** Rejeita com `OfflineError` se a gravação exige internet e não há. */
  runAsync(vars: V): Promise<void>
  pending: boolean
}

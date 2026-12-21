import { hashKey, useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useToast } from './useToast'

export interface OptimisticSpec<V> {
  /** Gravações do mesmo escopo saem em ordem. Quem mexe nas mesmas `keys` deve usar o mesmo escopo. */
  scope: string
  mutate: (vars: V) => Promise<void>
  /**
   * Muda o cache na hora, com objetos novos: nunca muta o que já está lá. Pode rodar de novo para a mesma
   * gravação, quando outra da fila falha: ids e datas novos vêm em `vars`, não são criados aqui.
   */
  apply: (qc: QueryClient, vars: V) => void
  /** Prefixos das consultas afetadas. */
  keys: QueryKey[]
  /** Erro que a própria tela explica: desfaz do mesmo jeito, mas sem o aviso geral. */
  explained?: (error: unknown) => boolean
  /** Feita pelo app, sem a pessoa pedir: não conta como mudança dela que falta salvar. */
  background?: boolean
}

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

/**
 * Gravação que aparece na tela antes de o banco responder. Os avisos ficam nas opções do useMutation
 * (e não no mutate) porque precisam rodar mesmo se o componente já saiu da tela.
 */
export function useOptimistic<V>({ scope, mutate, apply, keys, explained, background = false }: OptimisticSpec<V>): {
  run(vars: V): void
  runAsync(vars: V): Promise<void>
  pending: boolean
} {
  const queryClient = useQueryClient()
  const toast = useToast()
  const mutationKey = [scope]
  const queues = queuesOf(queryClient)
  // a gravação que está começando ou terminando conta como pendente
  const pendingInScope = () => queryClient.isMutating({ mutationKey, exact: true })

  const mutation = useMutation({
    mutationKey,
    meta: { background },
    scope: { id: scope },
    mutationFn: mutate,
    onMutate: (vars) => {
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
      return { queue, write }
    },
    onError: (error, _vars, context) => {
      // Se o cache foi esvaziado (troca de conta), a fila já não é a atual: não traz de volta dados antigos.
      if (context && queues.get(scope) === context.queue && pendingInScope() > 0) {
        context.queue.writes = context.queue.writes.filter((write) => write !== context.write)
        rebuild(queryClient, context.queue)
      }
      if (!explained?.(error)) toast.show({ message: 'Não deu para salvar. Tente de novo.', icon: 'fechar' })
    },
    onSettled: (_data, _error, _vars, context) => {
      if (!context || queues.get(scope) !== context.queue || pendingInScope() > 1) return
      queues.delete(scope)
      for (const queryKey of context.queue.keys.values()) void queryClient.invalidateQueries({ queryKey })
    },
  })

  return {
    run: (vars) => mutation.mutate(vars),
    runAsync: (vars) => mutation.mutateAsync(vars),
    pending: mutation.isPending,
  }
}

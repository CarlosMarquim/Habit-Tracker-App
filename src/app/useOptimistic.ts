import { useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useToast } from './useToast'

export interface OptimisticSpec<V> {
  /** Gravações do mesmo escopo saem em ordem. Quem mexe nas mesmas `keys` deve usar o mesmo escopo. */
  scope: string
  mutate: (vars: V) => Promise<void>
  /** Muda o cache na hora, com objetos novos: nunca muta o que já está lá. */
  apply: (qc: QueryClient, vars: V) => void
  /** Prefixos das consultas afetadas. */
  keys: QueryKey[]
}

/**
 * Gravação que aparece na tela antes de o banco responder. Os avisos ficam nas opções do useMutation
 * (e não no mutate) porque precisam rodar mesmo se o componente já saiu da tela.
 */
export function useOptimistic<V>({ scope, mutate, apply, keys }: OptimisticSpec<V>): {
  run(vars: V): void
  runAsync(vars: V): Promise<void>
  pending: boolean
} {
  const queryClient = useQueryClient()
  const toast = useToast()
  const mutationKey = [scope]
  // a gravação que está terminando ainda conta como pendente aqui
  const isLastOfScope = () => queryClient.isMutating({ mutationKey, exact: true }) === 1

  const mutation = useMutation({
    mutationKey,
    scope: { id: scope },
    mutationFn: mutate,
    onMutate: (vars) => {
      // Uma releitura a caminho traria o valor velho por cima. Sem await: o cancelamento já vale nesta linha.
      for (const queryKey of keys) void queryClient.cancelQueries({ queryKey })
      const snapshot = keys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }))
      apply(queryClient, vars)
      return snapshot
    },
    onError: (_error, _vars, snapshot) => {
      // Com outra gravação na fila, restaurar a cópia apagaria a mudança dela.
      if (isLastOfScope()) snapshot?.forEach(([key, data]) => queryClient.setQueryData(key, data))
      toast.show({ message: 'Não deu para salvar. Tente de novo.', icon: 'fechar' })
    },
    onSettled: () => {
      if (!isLastOfScope()) return
      for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey })
    },
  })

  return {
    run: (vars) => mutation.mutate(vars),
    runAsync: (vars) => mutation.mutateAsync(vars),
    pending: mutation.isPending,
  }
}

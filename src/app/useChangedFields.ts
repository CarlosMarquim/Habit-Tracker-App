import { useRef } from 'react'

/** Listas contam como conjuntos: ordem e repetições não valem. Não serve para campo em que a ordem importa. */
const sameValue = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((item) => b.includes(item)) : a === b

export interface ChangedFields<F> {
  /** De `fields`, só o que difere do que está guardado agora ou já fez parte de uma gravação que falhou. */
  changes(fields: Partial<F>, stored: F): Partial<F>
  /** A gravação falhou, mas pode ter chegado ao banco: a próxima manda os mesmos campos de novo. */
  failed(patch: Partial<F>): void
}

/**
 * O que uma folha de edição manda ao banco. A folha guarda só o que a pessoa mexeu e mostra o resto como
 * está no cache: assim, salvar não desfaz o que mudou em outro aparelho. Uma por abertura da folha.
 */
export function useChangedFields<F extends object>(): ChangedFields<F> {
  const unsure = useRef(new Set<keyof F>())
  return {
    changes(fields, stored) {
      const patch: Partial<F> = {}
      for (const key of Object.keys(fields) as (keyof F)[]) {
        if (unsure.current.has(key) || !sameValue(fields[key], stored[key])) patch[key] = fields[key]
      }
      return patch
    },
    failed(patch) {
      for (const key of Object.keys(patch) as (keyof F)[]) unsure.current.add(key)
    },
  }
}

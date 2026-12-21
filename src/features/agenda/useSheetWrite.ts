import { useEffect, useRef, useState } from 'react'

export type SheetAction = 'save' | 'remove'

export interface SheetWrite {
  busy: SheetAction | null
  run(action: SheetAction, write: () => void | Promise<void>, onError?: (error: unknown) => void): Promise<void>
}

/**
 * Gravação feita de dentro de uma folha: uma de cada vez, e a folha só fecha quando ela dá certo. Se
 * falhar, a folha fica como está. Se a pessoa fechou antes da resposta, a resposta não fecha outra folha.
 */
export function useSheetWrite(onClose: () => void): SheetWrite {
  const [busy, setBusy] = useState<SheetAction | null>(null)
  // `busy` só muda no próximo desenho; a trava vale já no mesmo toque.
  const locked = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function run(action: SheetAction, write: () => void | Promise<void>, onError?: (error: unknown) => void) {
    if (locked.current) return
    locked.current = true
    setBusy(action)
    try {
      await write()
      if (mounted.current) onClose()
    } catch (error) {
      onError?.(error) // o aviso e o desfazer são de quem gravou
    } finally {
      locked.current = false
      setBusy(null)
    }
  }

  return { busy, run }
}

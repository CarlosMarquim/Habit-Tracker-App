import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Toast } from '../ui/Toast'
import { ToastContext, type ToastApi, type ToastMessage } from './useToast'

const TOAST_MS = 8_000

export function ToastProvider({ children }: { children: ReactNode }) {
  // o id faz um aviso igual ao anterior também contar como novo
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null)

  const api = useMemo<ToastApi>(
    () => ({ show: (next) => setToast((prev) => ({ ...next, id: (prev?.id ?? 0) + 1 })) }),
    [],
  )

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  function undo() {
    setToast(null)
    toast?.onUndo?.()
  }

  return (
    <ToastContext value={api}>
      {children}
      {/*
        Com uma folha ou um diálogo aberto, o Radix desliga os toques no resto da página e o esconde do
        leitor de tela. O aviso fica de fora disso; para o atributo valer, a moldura existe sempre.
      */}
      <div
        className="app-toast"
        style={{ pointerEvents: 'auto' }}
        data-radix-aria-hidden-exclude=""
        onMouseDown={(e) => e.preventDefault()} // não tira o foco (nem o teclado) do campo da folha
      >
        {toast ? <Toast key={toast.id} message={toast.message} icon={toast.icon} onUndo={toast.onUndo && undo} /> : null}
      </div>
    </ToastContext>
  )
}

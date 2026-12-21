import { createContext, useContext } from 'react'
import type { IconName } from '../ui/Icon'

export interface ToastMessage {
  message: string
  icon?: IconName
  onUndo?: () => void
}

export interface ToastApi {
  show(toast: ToastMessage): void
}

export const ToastContext = createContext<ToastApi | null>(null)

/** Mostra um aviso por 8 s; um aviso novo troca o anterior. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast precisa do ToastProvider')
  return api
}

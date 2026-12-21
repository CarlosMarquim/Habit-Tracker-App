import * as Dialog from '@radix-ui/react-dialog'
import { useRef } from 'react'
import { Button } from './Button'
import { useReturnFocus } from './useReturnFocus'

export interface ConfirmDialogProps {
  title: string
  text: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'neutral'
  loading?: boolean
  loadingLabel?: string
  open: boolean
  onConfirm?: () => void
  onCancel?: () => void
}

/** Pergunta de confirmação. O foco começa em Cancelar (a saída segura) e tocar fora não fecha. */
export function ConfirmDialog({ title, text, confirmLabel, cancelLabel = 'Cancelar', tone = 'danger', loading, loadingLabel, open, onConfirm, onCancel }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const focus = useReturnFocus()
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && !loading && onCancel?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="lm-root lm-dialog-wrap">
          <Dialog.Content
            className="lm-dialog"
            role="alertdialog"
            onCloseAutoFocus={focus.restore}
            onOpenAutoFocus={(e) => {
              focus.remember()
              e.preventDefault()
              cancelRef.current?.focus()
            }}
            onEscapeKeyDown={(e) => loading && e.preventDefault()}
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <Dialog.Title className="lm-dialog__title">{title}</Dialog.Title>
            <Dialog.Description className="lm-dialog__text">{text}</Dialog.Description>
            <Button variant={tone === 'danger' ? 'destructive' : 'primary'} size="lg" fullWidth loading={loading} loadingLabel={loadingLabel} onClick={onConfirm}>
              {confirmLabel}
            </Button>
            <button type="button" ref={cancelRef} className="lm-btn lm-btn--ghost lm-btn--full" disabled={loading} onClick={onCancel}>
              {cancelLabel}
            </button>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

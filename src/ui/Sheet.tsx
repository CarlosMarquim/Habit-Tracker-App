import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { useReturnFocus } from './useReturnFocus'

export interface SheetProps {
  title: string
  subtitle?: string
  open: boolean
  onClose: () => void
  /** Ao abrir, o foco vai para o primeiro campo de texto, e não para Fechar. */
  focusField?: boolean
  children?: ReactNode
  footer?: ReactNode
}

/** Folha que sobe de baixo. Radix cuida do foco, do Esc e de devolver o foco a quem abriu. */
export function Sheet({ title, subtitle, open, onClose, focusField, children, footer }: SheetProps) {
  // Com subtítulo, ele é a descrição. Sem, dizemos ao Radix que a falta é de propósito.
  const focus = useReturnFocus()
  const describedBy = subtitle ? {} : { 'aria-describedby': undefined }
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <div className="lm-root lm-sheet-wrap">
          <Dialog.Overlay className="lm-scrim" />
          <Dialog.Content
            className="lm-sheet"
            {...describedBy}
            onOpenAutoFocus={(e) => {
              focus.remember()
              const field = focusField && e.currentTarget instanceof HTMLElement ? e.currentTarget.querySelector('input') : null
              if (!field) return
              e.preventDefault()
              field.focus()
            }}
            onCloseAutoFocus={focus.restore}
          >
            <div className="lm-sheet__bar">
              <span className="lm-sheet__grab" aria-hidden="true" />
              <div className="lm-sheet__head">
                <Dialog.Close className="lm-textbtn">Fechar</Dialog.Close>
                <Dialog.Title className="lm-sheet__title">{title}</Dialog.Title>
                <span className="lm-textbtn" aria-hidden="true" />
              </div>
            </div>
            {subtitle ? <Dialog.Description className="lm-sheet__sub">{subtitle}</Dialog.Description> : null}
            <div className="lm-sheet__body">
              {children}
              {footer}
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

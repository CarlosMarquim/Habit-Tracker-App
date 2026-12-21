import * as Dialog from '@radix-ui/react-dialog'
import { useEffect, useRef, type ReactNode } from 'react'
import { useReturnFocus } from './useReturnFocus'
import { useVisibleViewport } from './useVisibleViewport'

export interface SheetProps {
  title: string
  subtitle?: string
  open: boolean
  onClose: () => void
  /** Ao abrir, o foco vai para o primeiro campo de texto, e não para Fechar. */
  focusField?: boolean
  /**
   * `id` do <form> dentro da folha. Com ele, o topo ganha o botão que o envia e "Fechar" vira "Cancelar".
   * É um botão de envio de verdade: Enter num campo do formulário também salva.
   */
  saveForm?: string
  saveLabel?: string
  /** Enquanto grava. Cancelar continua funcionando. */
  saveDisabled?: boolean
  children?: ReactNode
  footer?: ReactNode
}

/** Folha que sobe de baixo. Radix cuida do foco, do Esc e de devolver o foco a quem abriu. */
export function Sheet({ title, subtitle, open, onClose, focusField, saveForm, saveLabel = 'Salvar', saveDisabled, children, footer }: SheetProps) {
  // Com subtítulo, ele é a descrição. Sem, dizemos ao Radix que a falta é de propósito.
  const focus = useReturnFocus()
  const content = useRef<HTMLDivElement>(null)
  useVisibleViewport(open)
  // O campo ou botão que é desligado ao gravar perde o foco: ele fica na folha, e não solto na página.
  useEffect(() => {
    const focused = document.activeElement
    if (open && saveDisabled && (focused === document.body || focused?.matches(':disabled'))) content.current?.focus()
  }, [open, saveDisabled])
  const describedBy = subtitle ? {} : { 'aria-describedby': undefined }
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <div className="lm-root lm-sheet-wrap">
          <Dialog.Overlay className="lm-scrim" />
          <Dialog.Content
            ref={content}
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
            // Tocar no aviso (Desfazer) não é tocar fora da folha.
            onInteractOutside={(e) => e.target instanceof Element && e.target.closest('.lm-toast') && e.preventDefault()}
          >
            <div className="lm-sheet__bar">
              <span className="lm-sheet__grab" aria-hidden="true" />
              <div className="lm-sheet__head">
                <Dialog.Close className="lm-textbtn">{saveForm ? 'Cancelar' : 'Fechar'}</Dialog.Close>
                <Dialog.Title className="lm-sheet__title">{title}</Dialog.Title>
                {saveForm ? (
                  <button type="submit" form={saveForm} disabled={saveDisabled} className="lm-textbtn lm-textbtn--strong disabled:cursor-default disabled:opacity-40">
                    {saveLabel}
                  </button>
                ) : (
                  <span className="lm-textbtn" aria-hidden="true" />
                )}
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

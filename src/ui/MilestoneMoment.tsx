import * as Dialog from '@radix-ui/react-dialog'
import { Flame } from './Flame'
import { useReturnFocus } from './useReturnFocus'

const LINES: Record<number, string> = {
  7: 'Uma semana inteira de fogo.',
  30: 'Um mês na caverna sem apagar.',
  100: 'Cem dias. Isso já é quem você é.',
  180: 'Meio ano de fogo.',
  365: 'Um ano inteiro. Olhe para trás.',
  730: 'Dois anos. A caverna é sua.',
}

export interface MilestoneMomentProps {
  days: number
  open: boolean
  onDone: () => void
}

/** O momento do marco, em tela cheia. Qualquer toque fecha. */
export function MilestoneMoment({ days, open, onDone }: MilestoneMomentProps) {
  const focus = useReturnFocus()
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onDone()}>
      <Dialog.Portal>
        <Dialog.Content className="lm-root lm-marco fixed" onClick={onDone} onOpenAutoFocus={focus.remember} onCloseAutoFocus={focus.restore}>
          <Dialog.Title className="sr-only">{`Marco de ${days} dias`}</Dialog.Title>
          <div className="lm-marco__inner">
            <Flame state="marco" size={112} />
            <div className="lm-marco__n lm-num">{days}</div>
            <div className="lm-marco__unit">dias de fogo</div>
            <Dialog.Description className="lm-marco__line">{LINES[days] ?? 'Marco alcançado.'}</Dialog.Description>
            {/* Botão para teclado e leitor de tela; o toque dele sobe até a área inteira, que fecha. */}
            <button type="button" className="lm-marco__hint tap cursor-pointer rounded-pill px-4">
              Toque para continuar
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

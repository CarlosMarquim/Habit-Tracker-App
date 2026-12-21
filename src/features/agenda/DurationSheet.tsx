import { useId, useState } from 'react'
import { blockMinutes, type WeekBlock } from '../../domain/agenda'
import { formatMinutes } from '../../domain/format'
import { Button } from '../../ui/Button'
import { cx } from '../../ui/classes'
import { Sheet } from '../../ui/Sheet'
import { Stepper } from '../../ui/Stepper'

const STEP = 15
const DAY = 24 * 60

export interface DurationSheetProps {
  /** Um bloco já feito. `null` deixa a folha fechada. */
  block: WeekBlock | null
  type: string
  onSave: (minutes: number) => void
  onUnmark: () => void
  onClose: () => void
}

/** Ajustar a duração de um bloco feito, ou desmarcá-lo (AgendaDuracao). Não espera o banco. */
export function DurationSheet({ block, ...props }: DurationSheetProps) {
  return block ? <OpenDurationSheet key={block.id} block={block} {...props} /> : null
}

function OpenDurationSheet({ block, type, onSave, onUnmark, onClose }: DurationSheetProps & { block: WeekBlock }) {
  const formId = useId()
  const planned = blockMinutes(block)
  const actual = block.actualMinutes ?? planned
  /** `null`: o campo está vazio ou não é um número. */
  const [minutes, setMinutes] = useState<number | null>(actual)
  const [error, setError] = useState<string | undefined>()
  function change(value: number | null) {
    setMinutes(value)
    setError(undefined)
  }
  const shortcuts = [
    ...(planned > 30 ? [{ label: '−30 min', value: planned - 30 }] : []),
    { label: 'Como planejado', value: planned },
    { label: '+30 min', value: planned + 30 },
  ]

  return (
    <Sheet title="Duração realizada" subtitle={block.detail ? `${type} · ${block.detail}` : type} open onClose={onClose} saveForm={formId} saveDisabled={minutes === 0}>
      <form
        id={formId}
        className="grid gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (minutes === null) return setError('Use só números.')
          if (minutes === 0) return setError('Informe pelo menos 1 minuto.')
          if (minutes !== actual) onSave(minutes)
          onClose()
        }}
      >
        {/* O mínimo é 0, e não 1: um limite maior atrapalharia digitar o primeiro algarismo. */}
        <Stepper
          label="Minutos"
          value={minutes}
          step={STEP}
          max={DAY}
          unit={`min · planejado ${formatMinutes(planned)}`}
          error={error}
          onChange={(value) => change(value === null ? null : Math.round(value))}
        />
        <div className="lm-chips">
          {shortcuts.map(({ label, value }) => (
            <button key={label} type="button" className={cx('lm-chipbtn', value === minutes && 'lm-chipbtn--on')} aria-pressed={value === minutes} onClick={() => change(value)}>
              {label}
            </button>
          ))}
        </div>
        <p className="lm-sheet__note">A duração entra nas metas automáticas da semana.</p>
      </form>
      <Button
        variant="ghost"
        fullWidth
        onClick={() => {
          onUnmark()
          onClose()
        }}
      >
        Desmarcar bloco
      </Button>
    </Sheet>
  )
}

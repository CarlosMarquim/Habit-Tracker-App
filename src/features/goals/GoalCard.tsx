import { useId, type ReactNode } from 'react'
import type { Goal } from '../../domain/goals'
import { Card } from '../../ui/Card'
import { Icon } from '../../ui/Icon'
import { ProgressBar } from '../../ui/ProgressBar'
import type { GoalView } from './goalView'

const TITLE_BUTTON =
  'min-h-11 min-w-0 flex-1 cursor-pointer rounded-tile border-0 bg-transparent p-0 text-left text-subhead text-label wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring'

export interface GoalCardProps {
  goal: Goal
  view: GoalView
  /** O título da meta-mãe, se houver. */
  parentTitle?: string
  /** Embaixo de tudo o que é da própria meta: as ligadas a ela. */
  children?: ReactNode
  onToggle: () => void
  onOpen: () => void
  /** Sem ele, o progresso não se ajusta à mão: é a soma da agenda. */
  onAdjust?: () => void
}

/** Uma meta na aba Metas. Tocar no título abre a edição. */
export function GoalCard({ goal, view, parentTitle, children, onToggle, onOpen, onAdjust }: GoalCardProps) {
  const { progress } = view
  const noTargetId = useId()
  const noTarget = progress?.max === null
  const title = (
    <button type="button" className={TITLE_BUTTON} aria-label={`Editar ${goal.title}`} aria-describedby={noTarget ? noTargetId : undefined} onClick={onOpen}>
      {goal.title}
      {noTarget ? <span id={noTargetId} className="block text-footnote text-label-2">Sem alvo</span> : null}
    </button>
  )

  const notes = (
    <>
      {parentTitle === undefined ? null : <p className="m-0 text-footnote text-label-2 wrap-anywhere">Ligada a: {parentTitle}</p>}
      <GoalNotes view={view} />
    </>
  )

  if (progress === null) {
    return (
      <Card>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <GoalCheck goal={goal} onToggle={onToggle} />
            <div className="min-w-0 flex-1">
              <div className="flex">{title}</div>
              {notes}
            </div>
          </div>
          {children}
        </div>
      </Card>
    )
  }

  if (progress.max === null) {
    return (
      <Card>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            {title}
            {onAdjust ? (
              <button
                type="button"
                className="min-h-11 max-w-1/2 cursor-pointer rounded-pill border-0 bg-fill px-4 font-rounded text-body font-semibold text-label wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                aria-label={`Ajustar ${goal.title}: ${progress.text}`}
                onClick={onAdjust}
              >
                {progress.text}
              </button>
            ) : (
              <span className="font-rounded text-body font-semibold tabular-nums">{progress.text}</span>
            )}
          </div>
          {notes}
          {children}
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="flex flex-col gap-2">
        <div>
          <div className="flex items-center justify-between gap-3 pb-1">
            {title}
            <span className="lm-prog__val max-w-1/2 text-right wrap-anywhere">{progress.text}</span>
          </div>
          <ProgressBar value={progress.value} max={progress.max} name={goal.title} valueText={progress.text} showValue={false} />
        </div>
        {notes}
        {children}
        {onAdjust ? (
          <button
            type="button"
            className="min-h-11 cursor-pointer rounded-tile border-0 bg-transparent p-0 text-center text-subhead font-semibold text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            aria-label={`Atualizar progresso de ${goal.title}`}
            onClick={onAdjust}
          >
            Atualizar progresso
          </button>
        ) : null}
      </div>
    </Card>
  )
}

/** A caixinha de uma meta de concluir. */
export function GoalCheck({ goal, onToggle }: { goal: Goal; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      className="lm-check -ml-2"
      aria-checked={goal.done}
      aria-label={`${goal.title}: ${goal.done ? 'concluída' : 'concluir'}`}
      onClick={onToggle}
    >
      <span className={goal.done ? 'lm-tbox lm-tbox--on' : 'lm-tbox'}>{goal.done ? <Icon name="check" size={16} strokeWidth={2.6} /> : null}</span>
    </button>
  )
}

function GoalNotes({ view }: { view: GoalView }) {
  return view.notes.map((note) => (
    <p key={note} className={note === view.warning ? 'm-0 text-footnote font-semibold text-label' : 'm-0 flex items-center gap-2 text-footnote text-label-2'}>
      {note === view.source ? <span className="flex flex-none"><Icon name="agenda" size={16} /></span> : null}
      {note}
    </p>
  ))
}

import { useId, useRef, useState } from 'react'
import { useToday } from '../../app/useToday'
import { periodTitle } from '../../domain/format'
import type { Goal } from '../../domain/goals'
import { moveWithArrows } from '../../ui/arrowKeys'
import { Icon } from '../../ui/Icon'

export interface ParentFieldProps {
  /** As metas que podem ser a mãe. */
  options: Goal[]
  selected: Goal | null
  disabled?: boolean
  onChange: (id: string | null) => void
}

/** A linha "Meta-mãe" (MetaCriarAgenda). Tocar nela abre as opções ali mesmo; escolher com um toque as fecha. */
export function ParentField({ options, selected, disabled, onChange }: ParentFieldProps) {
  const today = useToday()
  const listId = useId()
  const rowRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const title = selected?.title ?? 'Nenhuma'
  const choices = [null, ...options]
  const current = choices.findIndex((goal) => goal?.id === selected?.id)
  return (
    <div className="grid gap-2">
      <div className="lm-item">
        <button
          ref={rowRef}
          type="button"
          className="lm-item__main"
          aria-label={`Meta-mãe: ${title}`}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          disabled={disabled}
          onClick={() => setOpen(!open)}
        >
          <span className="lm-item__body wrap-anywhere">
            <span className="lm-item__title">{title}</span>
            <span className="lm-item__sub">Meta-mãe</span>
          </span>
          <span className="lm-item__chev" aria-hidden="true">
            <Icon name={open ? 'baixo' : 'seta'} size={18} />
          </span>
        </button>
      </div>
      {open ? (
        <div id={listId} role="radiogroup" aria-label="Meta-mãe" className="grid gap-1 pl-3.5">
          {choices.map((goal, i) => (
            <button
              key={goal?.id ?? ''}
              type="button"
              role="radio"
              aria-checked={i === current}
              tabIndex={i === current ? 0 : -1}
              disabled={disabled}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-tile border-0 bg-transparent p-0 pr-3 text-left text-subhead text-label focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
              onClick={() => {
                onChange(goal?.id ?? null)
                setOpen(false)
                rowRef.current?.focus() // a opção com o foco some
              }}
              onKeyDown={(e) => moveWithArrows(e, i, choices.length, (next) => onChange(choices[next]?.id ?? null))}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">
                {goal?.title ?? 'Nenhuma'}
                {goal ? <span className="block text-footnote text-label-2">{periodTitle(goal.layer, goal.period, today)}</span> : null}
              </span>
              {i === current ? <span className="flex flex-none text-accent-text"><Icon name="check" size={18} /></span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

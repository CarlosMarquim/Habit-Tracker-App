import { formatMinutes } from '../domain/format'
import { cx } from './classes'
import type { CategoryColor } from './ColorSwatches'
import { Icon } from './Icon'

export interface AgendaBlockProps {
  start: string
  end: string
  type: string
  detail?: string | null
  category: CategoryColor
  now?: boolean
  past?: boolean
  /** Sem ele, o bloco não tem o botão de marcar (rotina base). */
  done?: boolean
  planned?: number
  actual?: number | null
  /** Marcar como feito. */
  onToggle?: () => void
  /** Tocar num bloco já feito ajusta a duração. Sem ele, o feito é só um sinal, sem toque. */
  onAdjust?: () => void
  /** Editar o bloco. Sem ele, o texto não é tocável. */
  onOpen?: () => void
  className?: string
}

export function AgendaBlock({ start, end, type, detail, category, now, past, done, planned, actual, onToggle, onAdjust, onOpen, className }: AgendaBlockProps) {
  const differs = done && actual != null && planned != null && actual !== planned
  const text = (
    <>
      <span className="lm-block__time">
        {`${start} – ${end}`}
        {now && !done ? <span className="lm-now">Agora</span> : null}
        {differs ? <span className="lm-block__real">feito em {formatMinutes(actual)}</span> : null}
      </span>
      <span className="lm-block__title block">
        {type}
        {detail ? <span className="lm-block__detail"> · {detail}</span> : null}
      </span>
    </>
  )
  return (
    <div className={cx('lm-root lm-block', now && 'lm-block--now', past && !done && 'lm-block--past', done && 'lm-block--done', className)} aria-current={now ? 'time' : undefined}>
      <span className="lm-block__bar" style={{ background: `var(--cat-${category})` }} aria-hidden="true" />
      {onOpen ? (
        <button
          type="button"
          className="lm-block__body min-h-11 cursor-pointer rounded-tile border-0 bg-transparent p-0 text-left wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          aria-label={`Editar ${type}${detail ? ` · ${detail}` : ''}, das ${start} às ${end}`}
          onClick={onOpen}
        >
          {text}
        </button>
      ) : (
        <div className="lm-block__body wrap-anywhere">{text}</div>
      )}
      {done && !onAdjust ? (
        <span role="img" className="lm-check lm-check--feito cursor-default" aria-label={`${type}: feito`}>
          <span className="lm-check__dot"><Icon name="check" size={18} strokeWidth={2.6} /></span>
        </span>
      ) : done !== undefined ? (
        <button
          type="button"
          role="checkbox"
          className={cx('lm-check', done && 'lm-check--feito')}
          aria-checked={done}
          aria-label={`${type}${done ? ': feito. Toque para ajustar a duração' : ': marcar bloco como feito'}`}
          onClick={done ? onAdjust : onToggle}
        >
          <span className="lm-check__dot">{done ? <Icon name="check" size={18} strokeWidth={2.6} /> : null}</span>
        </button>
      ) : null}
    </div>
  )
}

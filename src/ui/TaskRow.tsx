import { useId } from 'react'
import { cx } from './classes'
import { Icon } from './Icon'

export interface TaskRowProps {
  title: string
  due?: string
  overdue?: boolean
  done?: boolean
  onToggle?: () => void
  /** Sem ele, o texto não é tocável. */
  onOpen?: () => void
  className?: string
}

export function TaskRow({ title, due, overdue, done, onToggle, onOpen, className }: TaskRowProps) {
  const dueId = useId()
  const text = (
    <>
      <span className="lm-task__title block">{title}</span>
      {due ? (
        <span id={dueId} className="lm-task__due block">
          {overdue ? (
            <span className="lm-since">
              <Icon name="relogio" size={13} />
              {due}
            </span>
          ) : (
            due
          )}
        </span>
      ) : null}
    </>
  )
  return (
    <div className={cx('lm-root lm-task', done && 'lm-task--done', overdue && 'lm-task--late', className)}>
      <button type="button" role="checkbox" className="lm-check" aria-checked={!!done} aria-label={`${title}: ${done ? 'concluída' : 'concluir'}`} onClick={onToggle}>
        <span className={cx('lm-tbox', done && 'lm-tbox--on')}>{done ? <Icon name="check" size={16} strokeWidth={2.6} /> : null}</span>
      </button>
      {onOpen ? (
        <button
          type="button"
          className="lm-task__body min-h-11 cursor-pointer rounded-tile border-0 bg-transparent p-0 text-left wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          aria-label={`Editar ${title}`}
          aria-describedby={due ? dueId : undefined}
          onClick={onOpen}
        >
          {text}
        </button>
      ) : (
        <div className="lm-task__body wrap-anywhere">{text}</div>
      )}
    </div>
  )
}

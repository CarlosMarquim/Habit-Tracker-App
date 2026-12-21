import { cx } from './classes'
import { Flame, type FireState } from './Flame'
import { Icon } from './Icon'

export interface FireHeaderProps {
  state: FireState
  message: string
  streak: number
  caveDay: number
  done: number
  total: number
  /** Quantos hábitos faltam para o dia acender. */
  missing: number
  freezeAvailable: boolean
  className?: string
}

/** O fogo do dia no topo de Hoje. Só mostra: quem calcula é o domínio. */
export function FireHeader({ state, message, streak, caveDay, done, total, missing, freezeAvailable, className }: FireHeaderProps) {
  const lit = state === 'aceso' || state === 'marco'
  const missingLabel = `${missing === 1 ? 'falta' : 'faltam'} ${missing}`
  return (
    <section className={cx('lm-root lm-card lm-fire', `lm-fire--${state}`, lit && 'lm-card--glow', className)} aria-label="Fogo de hoje">
      <Flame state={state} size={56} />
      <div>
        <div className="lm-fire__count">
          <span className="lm-fire__n lm-num">{streak}</span>
          <span className="lm-fire__unit">{streak === 1 ? 'dia de fogo' : 'dias de fogo'}</span>
        </div>
        <div className="lm-fire__day">
          Dia <b>{caveDay}</b> na caverna
        </div>
      </div>
      <p className="lm-fire__msg" role="status">{message}</p>
      <div className="lm-fire__foot">
        {total > 0 ? (
          <div className="lm-today flex-wrap" role="img" aria-label={`${done} de ${total} hábitos feitos hoje${lit ? '' : `, ${missingLabel} para acender`}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={cx('lm-today__sq', i < done && 'lm-today__sq--done')}>
                {i < done ? <Icon name="check" size={14} strokeWidth={2.6} /> : null}
              </span>
            ))}
            <span className="lm-today__count">
              {`${done}/${total}`}
              {state === 'brasa' || state === 'apagado' ? <span className="lm-today__miss">{` · ${missingLabel}`}</span> : null}
            </span>
          </div>
        ) : null}
        <span className={cx('lm-chip', freezeAvailable ? 'lm-chip--on' : 'lm-chip--used')}>
          <Icon name="gelo" size={15} />
          {freezeAvailable ? 'Congelamento disponível' : 'Congelamento usado'}
        </span>
      </div>
    </section>
  )
}

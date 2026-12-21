import type { CSSProperties } from 'react'
import { cx } from './classes'
import { Icon } from './Icon'

export type GridCell = 'f' | 'x' | 'e' | 'n'
export type GridDayState = 'aceso' | 'brasa' | 'apagado' | ''

export interface HabitGridDay {
  /** O nome acessível do dia, que já diz o que aconteceu nele. */
  label: string
  state: GridDayState
  today?: boolean
  /** Dia que ainda não chegou: aparece, mas não abre. */
  disabled?: boolean
}

export interface HabitGridProps {
  month: string
  days: HabitGridDay[]
  habits: { name: string; cells: GridCell[] }[]
  /** Aparece no lugar das linhas quando não há hábito no mês. */
  emptyText?: string
  onDayClick?: (index: number) => void
  onPrev?: () => void
  onNext?: () => void
  prevDisabled?: boolean
  nextDisabled?: boolean
  className?: string
}

const LEGEND: [string, string][] = [
  ['f', 'Feito'], ['x', 'Não feito'], ['e', 'Vazio'], ['n', 'Neutro'], ['aceso', 'Aceso'], ['brasa', 'Brasa'], ['apagado', 'Apagado'],
]

/** Grade do mês: uma coluna por dia, uma linha por hábito e a linha do fogo. Tocar num dia abre o detalhe. */
export function HabitGrid({ month, days, habits, emptyText, onDayClick, onPrev, onNext, prevDisabled, nextDisabled, className }: HabitGridProps) {
  const columns: CSSProperties = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }
  const todayIndex = days.findIndex((day) => day.today)
  const lit = days.filter((day) => day.state === 'aceso').length
  const empty = habits.length === 0

  function strip(cells: { key: number; className: string }[]) {
    return (
      <div className="lm-strip" style={columns} aria-hidden="true">
        {cells.map((cell) => <span key={cell.key} className={cell.className} />)}
      </div>
    )
  }
  const cellClass = (value: string, i: number) => cx('lm-c', `lm-c--${value || 'e'}`, days[i].today && 'lm-c--today')

  return (
    <section className={cx('lm-root lm-card lm-grid', className)} aria-label={`Grade de ${month}`}>
      <div className="lm-grid__head">
        <button type="button" className="lm-iconbtn" aria-label="Mês anterior" onClick={onPrev} disabled={prevDisabled}>
          <Icon name="voltar" size={20} />
        </button>
        <h3 className="lm-grid__title">{month}</h3>
        <button type="button" className="lm-iconbtn" aria-label="Próximo mês" onClick={onNext} disabled={nextDisabled}>
          <Icon name="seta" size={20} />
        </button>
        <span className="lm-grid__sub">{`${lit} ${lit === 1 ? 'dia aceso' : 'dias acesos'}`}</span>
      </div>
      {empty ? (
        <p className="m-0 py-4 text-center text-footnote text-label-2">{emptyText}</p>
      ) : (
        <div className="relative">
          <div>
            <div className="lm-strip__label"><span>Fogo do dia</span><span /></div>
            {strip(days.map((day, i) => ({ key: i, className: cellClass(day.state, i) })))}
            <div className="lm-days" style={{ ...columns, marginTop: 4 }} aria-hidden="true">
              {days.map((_, i) => (
                <span key={i}>{i === todayIndex || ((i === 0 || i % 7 === 0) && (todayIndex < 0 || Math.abs(i - todayIndex) >= 3)) ? i + 1 : ''}</span>
              ))}
            </div>
          </div>
          {habits.map((habit, row) => {
            const done = habit.cells.filter((cell) => cell === 'f').length
            const due = habit.cells.filter((cell) => cell === 'f' || cell === 'x').length
            return (
              <div key={row} className="mt-3">
                <div className="lm-strip__label"><span>{habit.name}</span><span>{`${done}/${due}`}</span></div>
                {strip(habit.cells.map((cell, i) => ({ key: i, className: cellClass(cell, i) })))}
              </div>
            )
          })}
          {/* A camada de toque: uma coluna inteira por dia, por cima das linhas. */}
          {/* Sem espaço entre os botões, e 1,5 px a mais de cada lado: cada um cobre meia folga de cada lado da coluna, sem zona morta nem sobreposição. */}
          <div className="absolute inset-y-0 -inset-x-[1.5px] grid" style={columns}>
            {days.map((day, i) => (
              <button
                key={i}
                type="button"
                aria-label={day.label}
                disabled={day.disabled}
                aria-current={day.today ? 'date' : undefined}
                onClick={() => onDayClick?.(i)}
                className="m-0 cursor-pointer appearance-none rounded-sm border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-default"
              />
            ))}
          </div>
        </div>
      )}
      {empty ? null : (
        <div className="lm-legend" aria-hidden="true">
          {LEGEND.map(([value, text]) => (
            <span key={value}><span className={`lm-c lm-c--${value}`} />{text}</span>
          ))}
        </div>
      )}
      {empty || !onDayClick ? null : <p className="lm-grid__hint">Toque num dia para ver o detalhe.</p>}
    </section>
  )
}

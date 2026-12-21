import { useId } from 'react'
import { cx } from './classes'

export type FireState = 'pendente' | 'aceso' | 'brasa' | 'apagado' | 'marco'

export interface FlameProps {
  state?: FireState
  size?: number
  label?: string
  className?: string
}

const OUTER = 'M32 3C36 15 49 24 52 40c3 18-7 35-20 37C19 75 9 63 11 47c1-9 6-15 9-22 2 6 4 10 7 12-1-12 1-24 5-34z'
const INNER = 'M32 36c3 9 10 14 10 24 0 9-5 14-10 14s-10-5-10-13c0-7 5-11 7-17 1 4 2 6 4 7-1-5-2-10-1-15z'

const LABELS: Record<FireState, string> = {
  aceso: 'Fogo aceso',
  pendente: 'Fogo ainda não aceso hoje',
  brasa: 'Fogo em brasa: ontem não acendeu, o congelamento protegeu',
  apagado: 'Fogo recomeçando',
  marco: 'Fogo aceso, marco alcançado',
}

/** O fogo do dia. */
export function Flame({ state = 'aceso', size = 64, label, className }: FlameProps) {
  const id = useId()
  const lit = state === 'aceso' || state === 'marco'
  const ember = state === 'brasa'

  let body
  if (lit) {
    body = (
      <g>
        <path d={OUTER} fill={`url(#${id}o)`} />
        <path d={INNER} fill={`url(#${id}i)`} opacity={0.95} />
      </g>
    )
  } else if (ember) {
    body = (
      <g>
        <g transform="translate(0 35) scale(1 .56)">
          <path d={OUTER} fill={`url(#${id}o)`} />
        </g>
        <circle cx={22} cy={30} r={1.8} fill="var(--accent-500)" opacity={0.7} />
        <circle cx={41} cy={24} r={1.4} fill="var(--accent-300)" opacity={0.6} />
        <circle cx={33} cy={16} r={1.1} fill="var(--accent-500)" opacity={0.5} />
      </g>
    )
  } else if (state === 'pendente') {
    body = <path d={OUTER} fill="var(--accent-soft)" stroke="var(--accent-text)" strokeWidth={2} strokeDasharray="4 4" strokeLinejoin="round" />
  } else {
    body = (
      <g>
        <path d={OUTER} fill="none" stroke="var(--label-3)" strokeWidth={1.5} strokeDasharray="1.5 4" strokeLinecap="round" opacity={0.8} />
        <ellipse cx={32} cy={72} rx={6} ry={3.2} fill="var(--accent-700)" />
        <circle cx={32} cy={70.5} r={1.8} fill="var(--accent-300)" />
      </g>
    )
  }

  return (
    <span className={cx('lm-flame', `lm-flame--${state}`, className)} role="img" aria-label={label ?? LABELS[state]} style={{ width: size, height: size * 1.25 }}>
      <span className="lm-flame__halo" />
      {state === 'marco' ? <span className="lm-flame__ring" /> : null}
      <svg key={state} viewBox="0 0 64 80" width={size} height={size * 1.25} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}o`} x1={0} y1={1} x2={0} y2={0}>
            <stop offset="0" stopColor={ember ? 'var(--accent-900)' : 'var(--accent-700)'} />
            <stop offset=".55" stopColor={ember ? 'var(--accent-700)' : 'var(--accent-500)'} />
            <stop offset="1" stopColor={ember ? 'var(--accent-500)' : 'var(--accent-300)'} />
          </linearGradient>
          <linearGradient id={`${id}i`} x1={0} y1={1} x2={0} y2={0}>
            <stop offset="0" stopColor="var(--accent-100)" />
            <stop offset="1" stopColor="var(--accent-300)" />
          </linearGradient>
        </defs>
        {body}
      </svg>
    </span>
  )
}

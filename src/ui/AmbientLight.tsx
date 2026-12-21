import { cx } from './classes'
import type { FireState } from './Flame'

export interface AmbientLightProps {
  state: FireState
  className?: string
}

const LIGHT: Partial<Record<FireState, string>> = { aceso: 'lit', marco: 'lit', brasa: 'ember', pendente: 'idle' }

/** Brilho de fundo que acompanha o fogo. Apagado: sem brilho. */
export function AmbientLight({ state, className }: AmbientLightProps) {
  const light = LIGHT[state]
  return light ? <div className={cx('lm-ambient', `lm-ambient--${light}`, className)} aria-hidden="true" /> : null
}

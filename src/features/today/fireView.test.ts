import { describe, expect, it } from 'vitest'
import { computeStreak, type StreakResult } from '../../domain/streak'
import { doneIdx, h } from '../../domain/test-helpers'
import { fireView } from './fireView'

const HOJE = '2026-12-18'
const ONTEM = '2026-12-17'

function sequencia(mudancas: Partial<StreakResult> = {}): StreakResult {
  return {
    current: 11, todayLit: false, countedToday: 5, doneToday: 3, missingToLight: 1,
    freezeAvailable: true, history: new Map([[ONTEM, 'lit']]), milestoneToday: null, ...mudancas,
  }
}
const aceso = { todayLit: true, doneToday: 4, missingToLight: 0 }

describe('fireView', () => {
  it('pendente diz quanto falta, no singular e no plural', () => {
    expect(fireView(sequencia(), HOJE, 47)).toEqual({ state: 'pendente', message: 'Falta 1 para acender.' })
    expect(fireView(sequencia({ missingToLight: 2 }), HOJE, 47)).toEqual({ state: 'pendente', message: 'Faltam 2 para acender.' })
  })

  it('aceso mostra o dia na caverna', () => {
    expect(fireView(sequencia(aceso), HOJE, 47)).toEqual({ state: 'aceso', message: 'Dia 47. Fogo aceso.' })
  })

  it('ontem congelado e hoje pendente: brasa', () => {
    expect(fireView(sequencia({ history: new Map([[ONTEM, 'frozen']]) }), HOJE, 47)).toEqual({
      state: 'brasa', message: 'Brasa. Hoje você reacende.',
    })
  })

  it('ontem apagado e hoje pendente: recomeço', () => {
    expect(fireView(sequencia({ current: 0, history: new Map([[ONTEM, 'out']]) }), HOJE, 47)).toEqual({
      state: 'apagado', message: 'De volta à caverna. Hoje o fogo recomeça.',
    })
  })

  it('só ontem importa: brasa de anteontem não aparece hoje', () => {
    const history = new Map([['2026-12-16', 'frozen'], [ONTEM, 'lit']] as const)
    expect(fireView(sequencia({ history }), HOJE, 47).state).toBe('pendente')
  })

  it.each(['frozen', 'out'] as const)('ontem %s e hoje aceso: aceso', (status) => {
    expect(fireView(sequencia({ ...aceso, history: new Map([[ONTEM, status]]) }), HOJE, 47).state).toBe('aceso')
  })

  it('marco', () => {
    expect(fireView(sequencia({ ...aceso, current: 30, milestoneToday: 30 }), HOJE, 47)).toEqual({
      state: 'marco', message: '30 dias. Marco alcançado.',
    })
  })

  it('nenhum hábito na conta hoje', () => {
    const criadoHoje = computeStreak([h('a', [HOJE, null])], doneIdx({}), HOJE)
    expect(fireView(criadoHoje, HOJE, 1)).toEqual({ state: 'pendente', message: 'Hoje não conta para o fogo.' })
  })
})

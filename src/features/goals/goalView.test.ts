import { expect, it } from 'vitest'
import type { AutoProgress, Goal } from '../../domain/goals'
import { goalView } from './goalView'

const tipos = new Map([['e', 'Estudo'], ['f', 'Faculdade'], ['t', 'Treino']])
const numero = (extra: Partial<Goal> = {}): Goal => ({
  id: 'g', title: 'Meta', layer: 'week', period: '2026-12-21', kind: 'number', target: 15, unit: null,
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: [], autoMode: null, ...extra,
})
const automatica = (extra: Partial<Goal> = {}) => numero({ autoMode: 'hours', linkedTypeIds: ['f', 'e'], ...extra })
const soma = (done: number, planned: number, shortfall = false): AutoProgress => ({ done, planned, shortfall })

it('horas somadas da agenda: progresso, planejado, falta e origem', () => {
  expect(goalView(automatica(), soma(9, 13, true), tipos, false)).toEqual({
    progress: { value: 9, max: 15, text: '9 / 15 h' },
    complete: false,
    notes: ['Planejado: 13 h (9 h feitas e 4 h por fazer)', 'O planejado não chega a 15 h.', 'Somado da agenda: Estudo, Faculdade'],
    warning: 'O planejado não chega a 15 h.',
    source: 'Somado da agenda: Estudo, Faculdade',
  })
})

it('modo vezes conta blocos, com singular quando é um só', () => {
  const vezes = automatica({ autoMode: 'times', target: 5, linkedTypeIds: ['t'] })
  const view = goalView(vezes, soma(3, 5), tipos, false)
  expect(view.progress?.text).toBe('3 / 5 vezes')
  expect(view.notes).toEqual(['Planejado: 5 vezes (3 feitas e 2 por fazer)', 'Somado da agenda: Treino'])
  expect(goalView({ ...vezes, target: 1 }, soma(1, 1), tipos, false).progress?.text).toBe('1 / 1 vez')
  expect(goalView({ ...vezes, target: null }, soma(1, 2), tipos, false).notes[0]).toBe('Planejado: 2 vezes (1 feita e 1 por fazer)')
})

it('a unidade da meta automática segue o modo, e não a que ficou guardada', () => {
  expect(goalView(automatica({ unit: 'páginas' }), soma(1.5, 1.5, true), tipos, false).progress?.text).toBe('1,5 / 15 h')
})

it('sem alvo: só o número e a unidade, nunca completa e sem aviso de falta', () => {
  const paginas = goalView(numero({ target: null, unit: 'páginas', manualProgress: 86 }), null, tipos, false)
  expect(paginas).toEqual({ progress: { value: 86, max: null, text: '86 páginas' }, complete: false, notes: [], warning: null, source: null })
  const horas = goalView(automatica({ target: null }), soma(9, 13), tipos, false)
  expect(horas.progress).toEqual({ value: 9, max: null, text: '9 h' })
  expect(horas).toMatchObject({ complete: false, warning: null })
})

it('meta à mão sem unidade mostra só os números', () => {
  expect(goalView(numero({ manualProgress: 2.5 }), null, tipos, false).progress?.text).toBe('2,5 / 15')
})

it('passar do alvo mostra o valor de verdade', () => {
  expect(goalView(numero({ manualProgress: 17, unit: 'h' }), null, tipos, false)).toMatchObject({
    progress: { value: 17, max: 15, text: '17 / 15 h' }, complete: true, notes: ['Concluída'],
  })
})

it('período encerrado registra o resultado e não fala mais do planejado', () => {
  expect(goalView(numero(), null, tipos, true).notes).toEqual(['Não concluída'])
  expect(goalView(numero({ manualProgress: 15 }), null, tipos, true).notes).toEqual(['Concluída'])
  expect(goalView(automatica(), soma(9, 9, true), tipos, true)).toMatchObject({
    notes: ['Somado da agenda: Estudo, Faculdade', 'Não concluída'], warning: null,
  })
})

it('meta de concluir não tem progresso', () => {
  expect(goalView(numero({ kind: 'check', target: null }), null, tipos, false)).toMatchObject({ progress: null, complete: false, notes: [] })
  expect(goalView(numero({ kind: 'check', target: null, done: true }), null, tipos, false)).toMatchObject({ complete: true, notes: ['Concluída'] })
  expect(goalView(numero({ kind: 'check', target: null }), null, tipos, true).notes).toEqual(['Não concluída'])
})

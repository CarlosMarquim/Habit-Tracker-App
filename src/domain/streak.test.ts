import { describe, expect, it } from 'vitest'
import { eachDay } from './dates'
import { computeStreak, tolerance } from './streak'
import { doneIdx, h } from './test-helpers'

// cinco hábitos criados num domingo, para o dia da criação (neutro) não interferir na semana de teste
const five = ['a', 'b', 'c', 'd', 'e'].map((id) => h(id, ['2026-12-06', null]))
const ALL = ['a', 'b', 'c', 'd', 'e']
const FOUR = ['a', 'b', 'c', 'd']
const THREE = ['a', 'b', 'c']
const run = (habits: typeof five, days: Record<string, string[]>, today: string) =>
  computeStreak(habits, doneIdx(days), today)

describe('foguinho', () => {
  it('acende com no máximo 1 faltando e mostra o que falta hoje', () => {
    const r = run(five, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR }, '2026-12-10')
    expect(r).toMatchObject({ current: 3, todayLit: false, countedToday: 5, doneToday: 0, missingToLight: 4, freezeAvailable: true })
    expect(r.history.get('2026-12-06')).toBe('neutral')
  })

  it('hoje aceso soma 1 ao número exibido', () => {
    const r = run(five, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR, '2026-12-10': FOUR }, '2026-12-10')
    expect(r).toMatchObject({ current: 4, todayLit: true, missingToLight: 0 })
  })

  it('o primeiro dia ruim congela sem perder a sequência', () => {
    const r = run(five, { '2026-12-07': ALL, '2026-12-08': ALL, '2026-12-09': THREE }, '2026-12-10')
    expect(r.history.get('2026-12-09')).toBe('frozen')
    expect(r).toMatchObject({ current: 2, freezeAvailable: false })
  })

  it('com o congelamento já gasto, o próximo dia ruim recomeça', () => {
    const r = run(five, { '2026-12-07': ALL, '2026-12-08': THREE, '2026-12-09': THREE }, '2026-12-10')
    expect([r.history.get('2026-12-08'), r.history.get('2026-12-09')]).toEqual(['frozen', 'out'])
    expect(r.current).toBe(0)
  })

  it('um dia ruim com a sequência em 0 não gasta o congelamento', () => {
    const r = run(five, { '2026-12-07': THREE, '2026-12-08': ALL, '2026-12-09': ALL, '2026-12-10': THREE }, '2026-12-11')
    expect([r.history.get('2026-12-07'), r.history.get('2026-12-10')]).toEqual(['out', 'frozen'])
    expect(r).toMatchObject({ current: 2, freezeAvailable: false })
  })

  it('o congelamento renova toda segunda e não acumula', () => {
    const fullWeek = Object.fromEntries(eachDay('2026-12-07', '2026-12-13').map((d) => [d, ALL]))
    const noAccumulation = run(five, { ...fullWeek, '2026-12-14': THREE, '2026-12-15': THREE }, '2026-12-16')
    expect([noAccumulation.history.get('2026-12-14'), noAccumulation.history.get('2026-12-15')]).toEqual(['frozen', 'out'])

    const renewed = run(five, { ...fullWeek, '2026-12-08': THREE, '2026-12-14': THREE }, '2026-12-15')
    expect(renewed.history.get('2026-12-14')).toBe('frozen')
    expect(renewed.current).toBe(6)
  })

  it('com 1 ou 2 hábitos, é preciso fazer todos', () => {
    const two = [h('a', ['2026-12-06', null]), h('b', ['2026-12-06', null])]
    const r = computeStreak(two, doneIdx({ '2026-12-07': ['a', 'b'], '2026-12-08': ['a'] }), '2026-12-09')
    expect(r.history.get('2026-12-08')).toBe('frozen')
    expect(r.current).toBe(1)
    expect([tolerance(2), tolerance(3)]).toEqual([0, 1])
  })

  it('dia sem hábitos na conta é neutro e não quebra a sequência', () => {
    const three = ['a', 'b', 'c'].map((id) => h(id, ['2026-12-06', '2026-12-10'], ['2026-12-12', null]))
    const abc = ['a', 'b', 'c']
    const r = computeStreak(three, doneIdx({ '2026-12-07': abc, '2026-12-08': abc, '2026-12-09': abc, '2026-12-12': abc }), '2026-12-13')
    expect([r.history.get('2026-12-10'), r.history.get('2026-12-11'), r.history.get('2026-12-12')]).toEqual(['neutral', 'neutral', 'lit'])
    expect(r.current).toBe(4)
  })

  it('criar hábitos à noite não estraga o dia', () => {
    const withNew = [...five, h('f', ['2026-12-09', null]), h('g', ['2026-12-09', null])]
    const r = run(withNew, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR }, '2026-12-10')
    expect(r.history.get('2026-12-09')).toBe('lit')
    expect(r).toMatchObject({ current: 3, countedToday: 7, missingToLight: 6 })
  })

  it('arquivar hoje não muda o passado', () => {
    const days = { '2026-12-07': ALL, '2026-12-08': THREE, '2026-12-09': FOUR }
    const archived = [...five.slice(0, 4), h('e', ['2026-12-06', '2026-12-10'])]
    const before = run(five, days, '2026-12-10')
    const after = run(archived, days, '2026-12-10')
    expect([...after.history]).toEqual([...before.history])
    expect(after.countedToday).toBe(4)
  })

  it('o período arquivado é neutro para aquele hábito', () => {
    const habits = [...five.slice(0, 4), h('e', ['2026-12-06', '2026-12-09'], ['2026-12-11', null])]
    const r = run(habits, { '2026-12-07': ALL, '2026-12-08': ALL, '2026-12-09': THREE, '2026-12-10': THREE }, '2026-12-11')
    expect([r.history.get('2026-12-09'), r.history.get('2026-12-10')]).toEqual(['lit', 'lit'])
  })

  it('corrigir ontem recalcula a sequência', () => {
    const before = run(five, { '2026-12-07': ALL, '2026-12-08': THREE }, '2026-12-09')
    expect(before.history.get('2026-12-08')).toBe('frozen')
    expect(before).toMatchObject({ current: 1, freezeAvailable: false })
    const after = run(five, { '2026-12-07': ALL, '2026-12-08': FOUR }, '2026-12-09')
    expect(after.history.get('2026-12-08')).toBe('lit')
    expect(after).toMatchObject({ current: 2, freezeAvailable: true })
  })

  it('a semana da virada do ano tem um congelamento só', () => {
    const newYear = ['a', 'b', 'c', 'd', 'e'].map((id) => h(id, ['2026-12-27', null]))
    const r = run(newYear, {
      '2026-12-28': ALL, '2026-12-29': THREE, '2026-12-30': ALL, '2026-12-31': ALL, '2027-01-01': THREE,
    }, '2027-01-02')
    expect([r.history.get('2026-12-29'), r.history.get('2027-01-01')]).toEqual(['frozen', 'out'])
    expect(r.current).toBe(0)
  })

  it('usuário sem hábitos não acende o foguinho', () => {
    const r = computeStreak([], new Map(), '2026-12-20')
    expect(r).toMatchObject({
      current: 0, todayLit: false, countedToday: 0, doneToday: 0, missingToLight: 0, freezeAvailable: true, milestoneToday: null,
    })
    expect(r.history.size).toBe(0)
  })

  it('avisa o marco de 7 dias no dia em que ele é alcançado', () => {
    const sixDays = Object.fromEntries(eachDay('2026-12-07', '2026-12-12').map((d) => [d, ALL]))
    expect(run(five, { ...sixDays, '2026-12-13': ALL }, '2026-12-13')).toMatchObject({ current: 7, milestoneToday: 7 })
    expect(run(five, sixDays, '2026-12-13')).toMatchObject({ current: 6, milestoneToday: null })
  })

  it('avisa o marco de 180 dias', () => {
    const three = ['a', 'b', 'c'].map((id) => h(id, ['2026-01-01', null]))
    const days = Object.fromEntries(eachDay('2026-01-01', '2026-06-29').map((d) => [d, THREE]))
    expect(computeStreak(three, doneIdx(days), '2026-06-29')).toMatchObject({ current: 180, milestoneToday: 180 })
  })

  it('aguenta 2 anos de histórico', () => {
    const three = ['a', 'b', 'c'].map((id) => h(id, ['2025-01-01', null]))
    const days = Object.fromEntries(eachDay('2025-01-01', '2026-12-31').map((d) => [d, ['a', 'b', 'c']]))
    expect(computeStreak(three, doneIdx(days), '2026-12-31')).toMatchObject({ current: 730, milestoneToday: 730 })
  })
})

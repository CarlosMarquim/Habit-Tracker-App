import { describe, expect, it } from 'vitest'
import type { WeekBlock } from './agenda'
import { canLinkTo, carryCandidates, carryOver, carryPlan, parentPeriods, pendingGoals, periodDays, periodKey, periodsOverlap, shiftPeriod, weeklyAutoProgress, type Goal } from './goals'

const block = (id: string, typeId: string, date: string, start: string, end: string, actual: number | null): WeekBlock =>
  ({ id, typeId, date, start, end, detail: null, done: actual !== null, actualMinutes: actual, origin: 'base' })
const goal = (over: Partial<Goal>): Goal => ({
  id: 'g', layer: 'week', period: '2026-12-21', title: 'Estudar 10 h', kind: 'number', target: 10, unit: 'horas',
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: ['study'], autoMode: 'hours', ...over,
})
const week: WeekBlock[] = [
  block('b1', 'study', '2026-12-21', '14:00', '17:00', 180),
  block('b2', 'study', '2026-12-22', '14:00', '16:00', 120),
  block('b3', 'study', '2026-12-21', '10:00', '11:00', null),
  block('b4', 'study', '2026-12-23', '14:00', '17:00', null),
  block('b5', 'study', '2026-12-24', '14:00', '16:00', null),
  block('b6', 'train', '2026-12-22', '18:00', '19:30', 90),
]

describe('metas', () => {
  it('calcula a chave do período, inclusive na virada do ano', () => {
    expect(periodKey('week', '2027-01-03')).toBe('2026-12-28')
    expect(periodKey('month', '2026-12-20')).toBe('2026-12')
    expect(periodKey('year', '2026-12-20')).toBe('2026')
  })

  it('só liga uma meta a outra de camada acima', () => {
    expect([canLinkTo('week', 'month'), canLinkTo('week', 'year'), canLinkTo('month', 'year')]).toEqual([true, true, true])
    expect([canLinkTo('month', 'week'), canLinkTo('year', 'year')]).toEqual([false, false])
  })

  it('soma as horas feitas e o que ainda está planejado', () => {
    expect(weeklyAutoProgress(goal({}), week, '2026-12-23')).toEqual({ done: 5, planned: 10, shortfall: false })
    expect(weeklyAutoProgress(goal({}), week, '2026-12-24')).toEqual({ done: 5, planned: 7, shortfall: true })
  })

  it('usa a duração ajustada do bloco', () => {
    const adjusted = week.map((b) => (b.id === 'b2' ? { ...b, actualMinutes: 60 } : b))
    expect(weeklyAutoProgress(goal({}), adjusted, '2026-12-23').done).toBe(4)
  })

  it('conta vezes quando a meta é de vezes', () => {
    const trainGoal = goal({ title: 'Treinar 5 vezes', linkedTypeIds: ['train'], autoMode: 'times', target: 5 })
    expect(weeklyAutoProgress(trainGoal, week, '2026-12-23')).toEqual({ done: 1, planned: 1, shortfall: true })
  })

  it('oferece trazer as metas pendentes e zera o progresso na cópia', () => {
    const goals = [
      goal({ id: 'g1', period: '2026-12-14', kind: 'check', done: true, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g2', period: '2026-12-14', kind: 'check', done: false, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g3', period: '2026-12-14', manualProgress: 8, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g4', period: '2026-12-14', manualProgress: 10, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g5', period: '2026-12-21', kind: 'check', done: false, linkedTypeIds: [], autoMode: null }),
    ]
    expect(pendingGoals(goals, 'week', '2026-12-14').map((g) => g.id)).toEqual(['g2', 'g3'])
    expect(carryOver(goals[2], '2026-12-21', 'n1', null)).toMatchObject({ id: 'n1', period: '2026-12-21', manualProgress: 0, done: false, title: 'Estudar 10 h' })
  })

  it('sem blocos, a meta automática fica zerada e avisa', () => {
    expect(weeklyAutoProgress(goal({}), [], '2026-12-23')).toEqual({ done: 0, planned: 0, shortfall: true })
  })
})

describe('períodos e metas trazidas', () => {
  const december = goal({ id: 'dez', layer: 'month', period: '2026-12', title: 'Dezembro', linkedTypeIds: [], autoMode: null })
  const weekGoal = goal({ id: 'sem', period: '2026-12-28', parentId: 'dez', linkedTypeIds: ['study', 'train'] })

  it('dá o primeiro e o último dia do período', () => {
    expect(periodDays('week', '2026-12-28')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
    expect(periodDays('month', '2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(periodDays('year', '2026')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  })

  it('anda para o período seguinte e para o anterior', () => {
    expect(shiftPeriod('month', '2026-12', 1)).toBe('2027-01')
    expect(shiftPeriod('month', '2026-01', -1)).toBe('2025-12')
    expect(shiftPeriod('week', '2026-12-28', 1)).toBe('2027-01-04')
    expect(shiftPeriod('year', '2026', 1)).toBe('2027')
  })

  it('diz se dois períodos se tocam', () => {
    expect(periodsOverlap('week', '2026-12-28', 'month', '2027-01')).toBe(true)
    expect(periodsOverlap('week', '2026-12-28', 'month', '2026-12')).toBe(true)
    expect(periodsOverlap('week', '2026-12-28', 'year', '2027')).toBe(true)
    expect(periodsOverlap('week', '2026-12-21', 'month', '2027-01')).toBe(false)
  })

  it('mantém a meta-mãe só se o período dela ainda cobre o novo', () => {
    expect(carryOver(weekGoal, '2027-01-04', 'n', december).parentId).toBeNull()
    expect(carryOver(weekGoal, '2026-12-28', 'n', december).parentId).toBe('dez')
    expect(carryOver(weekGoal, '2026-12-28', 'n', null).parentId).toBeNull()
    expect(carryOver(weekGoal, '2026-12-28', 'n', { ...december, id: 'outra' }).parentId).toBeNull()
  })

  it('a cópia não divide a lista de tipos com a original', () => {
    const copy = carryOver(weekGoal, '2026-12-28', 'n', december)
    expect(copy.linkedTypeIds).toEqual(['study', 'train'])
    expect(copy.linkedTypeIds).not.toBe(weekGoal.linkedTypeIds)
  })

  it('não oferece de novo a meta cujo título já existe no período', () => {
    const ler = goal({ id: 'ler', title: 'Ler' })
    const estudar = goal({ id: 'est', title: 'Estudar' })
    expect(carryCandidates([ler, estudar], [{ ...ler, id: 'x' }])).toEqual([estudar])
    expect(carryCandidates([ler], [])).toEqual([ler])
  })

  it('o título é comparado sem maiúsculas nem espaços em volta, e pendentes de título igual são oferecidas todas', () => {
    const ler = goal({ id: 'ler', title: 'Ler' })
    const ler2 = { ...ler, id: 'ler2' }
    expect(carryCandidates([ler, ler2], [])).toEqual([ler, ler2])
    expect(carryCandidates([ler, ler2], [{ ...ler, id: 'x', title: ' LER ' }])).toEqual([])
  })

  it('a cópia de uma pendente não esconde a outra de título igual', () => {
    const ler = goal({ id: 'ler', title: 'Ler' })
    const ler2 = { ...ler, id: 'ler2' }
    expect(carryPlan([ler, ler2], [{ ...ler, id: 'c1' }], new Map([['ler', 'c1']]))).toEqual([
      { goal: ler, step: 'present' }, { goal: ler2, step: 'create' },
    ])
  })

  it('a cópia que ficou sem as ligações é consertada, e uma só vez', () => {
    const estudar = goal({ id: 'est', title: 'Estudar' })
    const half = { ...estudar, id: 'x', linkedTypeIds: [] }
    const other = { ...estudar, id: 'est2' }
    expect(carryPlan([estudar, other], [half], new Map())).toEqual([
      { goal: estudar, step: 'repair', copyId: 'x' }, { goal: other, step: 'create' },
    ])
    // Mudou de nome, mas o aparelho sabe que é a cópia.
    expect(carryPlan([estudar], [{ ...half, title: 'Outro' }], new Map([['est', 'x']]))).toEqual([{ goal: estudar, step: 'repair', copyId: 'x' }])
  })

  it('meta da própria pessoa com o mesmo título conta como presente, e a origem sem tipos não conserta nada', () => {
    const estudar = goal({ id: 'est', title: 'Estudar' })
    const own = goal({ id: 'x', title: 'Estudar', autoMode: null, linkedTypeIds: [], manualProgress: 3 })
    expect(carryPlan([estudar], [own], new Map())).toEqual([{ goal: estudar, step: 'present' }])
    const halfSource = { ...estudar, linkedTypeIds: [] }
    expect(carryPlan([halfSource], [{ ...halfSource, id: 'x' }], new Map())).toEqual([{ goal: halfSource, step: 'present' }])
  })

  it('diz em que períodos pode estar a meta-mãe', () => {
    expect(parentPeriods('week', '2026-12-28')).toEqual([
      { layer: 'month', period: '2026-12' }, { layer: 'month', period: '2027-01' },
      { layer: 'year', period: '2026' }, { layer: 'year', period: '2027' },
    ])
    expect(parentPeriods('week', '2026-12-14')).toEqual([{ layer: 'month', period: '2026-12' }, { layer: 'year', period: '2026' }])
    expect(parentPeriods('month', '2027-01')).toEqual([{ layer: 'year', period: '2027' }])
    expect(parentPeriods('year', '2026')).toEqual([])
  })
})

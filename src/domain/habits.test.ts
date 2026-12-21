import { describe, expect, it } from 'vitest'
import {
  archiveHabit, canDeleteHabit, caveDay, monthTally, unmarkedOn, canEditDay, canToggleHabit, countedHabits, firstDay, isActiveOn, unarchiveHabit, type Habit,
} from './habits'
import { doneIdx, h } from './test-helpers'

const ids = (habits: Habit[]) => habits.map((x) => x.id)

describe('hábitos', () => {
  it('um hábito arquivado deixa de contar no dia do arquivamento', () => {
    const a = h('a', ['2026-12-07', '2026-12-10'])
    expect(isActiveOn(a, '2026-12-09')).toBe(true)
    expect(isActiveOn(a, '2026-12-10')).toBe(false)
  })

  it('hábito criado no dia só entra na conta se for marcado', () => {
    const habits = [h('a', ['2026-12-01', null]), h('new', ['2026-12-09', null])]
    expect(ids(countedHabits(habits, '2026-12-09', doneIdx({})))).toEqual(['a'])
    expect(ids(countedHabits(habits, '2026-12-09', doneIdx({ '2026-12-09': ['new'] })))).toEqual(['a', 'new'])
    expect(ids(countedHabits(habits, '2026-12-10', doneIdx({})))).toEqual(['a', 'new'])
  })

  it('o dia do desarquivamento segue a mesma regra', () => {
    const e = h('e', ['2026-12-01', '2026-12-09'], ['2026-12-11', null])
    expect(isActiveOn(e, '2026-12-10')).toBe(false)
    expect(ids(countedHabits([e], '2026-12-11', doneIdx({})))).toEqual([])
    expect(ids(countedHabits([e], '2026-12-11', doneIdx({ '2026-12-11': ['e'] })))).toEqual(['e'])
  })

  it('arquivar e desarquivar no mesmo dia não cria buraco', () => {
    const a = h('a', ['2026-12-01', null])
    expect(unarchiveHabit(archiveHabit(a, '2026-12-15'), '2026-12-15').periods).toEqual(a.periods)
  })

  it('arquivar no dia da criação remove o período vazio', () => {
    expect(archiveHabit(h('a', ['2026-12-15', null]), '2026-12-15').periods).toEqual([])
  })

  it('só deixa editar hoje e ontem', () => {
    expect(canEditDay('2026-12-20', '2026-12-20')).toBe(true)
    expect(canEditDay('2026-12-19', '2026-12-20')).toBe(true)
    expect(canEditDay('2026-12-18', '2026-12-20')).toBe(false)
    expect(canEditDay('2026-12-21', '2026-12-20')).toBe(false)
  })

  it('só deixa apagar no dia da criação', () => {
    const a = h('a', ['2026-12-20', null])
    expect(canDeleteHabit(a, '2026-12-20')).toBe(true)
    expect(canDeleteHabit(a, '2026-12-21')).toBe(false)
  })

  it('encontra o primeiro dia de todos os hábitos', () => {
    expect(firstDay([h('a', ['2026-12-07', null]), h('b', ['2026-11-30', '2026-12-01'])])).toBe('2026-11-30')
    expect(firstDay([])).toBeNull()
  })

  it('só dá para marcar num dia em que o hábito estava ativo e que ainda é editável', () => {
    const a = h('a', ['2026-12-01', null])
    const novo = h('novo', ['2026-12-10', null])
    const arquivadoHoje = h('arq', ['2026-12-01', '2026-12-10'])
    expect(canToggleHabit(a, '2026-12-10', '2026-12-10')).toBe(true)
    expect(canToggleHabit(a, '2026-12-09', '2026-12-10')).toBe(true)
    expect(canToggleHabit(novo, '2026-12-09', '2026-12-10')).toBe(false)
    expect(canToggleHabit(arquivadoHoje, '2026-12-10', '2026-12-10')).toBe(false)
    expect(canToggleHabit(a, '2026-12-08', '2026-12-10')).toBe(false)
  })
})

describe('dia na caverna, total do mês e pendentes', () => {
  it('conta os dias desde o primeiro hábito, sem zerar ao arquivar', () => {
    expect(caveDay([h('a', ['2026-12-01', null])], '2026-12-18')).toBe(18)
    expect(caveDay([h('a', ['2026-12-01', '2026-12-05'])], '2026-12-18')).toBe(18)
    expect(caveDay([], '2026-12-18')).toBe(0)
  })

  it('total do mês: hoje só entra se estiver marcado, e o dia da criação sem marca não conta', () => {
    const a = h('a', ['2026-12-10', null])
    const done = doneIdx({ '2026-12-11': ['a'], '2026-12-12': ['a'] })
    expect(monthTally(a, done, '2026-12-13')).toEqual({ done: 2, counted: 2 })
    expect(monthTally(a, doneIdx({ ...Object.fromEntries([['2026-12-11', ['a']], ['2026-12-13', ['a']]]) }), '2026-12-13'))
      .toEqual({ done: 2, counted: 3 })
  })

  it('total do mês: só olha o mês de hoje e hábito sem dias dá zero', () => {
    const a = h('a', ['2026-11-20', null])
    expect(monthTally(a, doneIdx({ '2026-11-25': ['a'], '2026-12-01': ['a'] }), '2026-12-02')).toEqual({ done: 1, counted: 1 })
    expect(monthTally(h('b', ['2026-12-13', null]), doneIdx({}), '2026-12-13')).toEqual({ done: 0, counted: 0 })
  })

  it('lista os hábitos que contam no dia e não foram feitos', () => {
    const habits = [h('a', ['2026-12-01', null]), h('b', ['2026-12-01', null]), h('novo', ['2026-12-13', null]), h('velho', ['2026-12-01', '2026-12-10'])]
    expect(ids(unmarkedOn(habits, doneIdx({ '2026-12-13': ['a'] }), '2026-12-13'))).toEqual(['b'])
    expect(ids(unmarkedOn(habits, doneIdx({ '2026-12-13': ['novo'] }), '2026-12-13'))).toEqual(['a', 'b'])
  })
})

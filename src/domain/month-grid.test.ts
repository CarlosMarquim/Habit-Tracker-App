import { describe, expect, it } from 'vitest'
import { buildMonthGrid } from './month-grid'
import { computeStreak } from './streak'
import { doneIdx, h } from './test-helpers'

const TODAY = '2026-12-10'

describe('grade do mês', () => {
  it('mostra feito, não feito, neutro, pendente e futuro', () => {
    const habits = [h('a', ['2026-12-07', null]), h('old', ['2026-11-01', '2026-11-30'])]
    const done = doneIdx({ '2026-12-07': ['a'], '2026-12-09': ['a'] })
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows.map((r) => r.habitId)).toEqual(['a'])
    expect(grid.rows[0].cells.slice(0, 11)).toEqual([
      'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'done', 'missed', 'done', 'empty', 'empty',
    ])
    expect([grid.dayRow[0], grid.dayRow[6], grid.dayRow[7], grid.dayRow[9], grid.dayRow[10]])
      .toEqual(['neutral', 'lit', 'frozen', 'pending', 'future'])
  })

  it('o dia da criação sem marcação fica neutro', () => {
    const habits = [h('n', ['2026-12-08', null])]
    const done = doneIdx({})
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows[0].cells.slice(6, 10)).toEqual(['neutral', 'neutral', 'missed', 'empty'])
  })

  it('hábito arquivado hoje fica neutro hoje e o futuro continua vazio', () => {
    const habits = [h('a', ['2026-12-07', TODAY])]
    const done = doneIdx({})
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows[0].cells.slice(8, 11)).toEqual(['missed', 'neutral', 'empty'])
  })

  it('uma marca num dia em que o hábito não estava ativo fica neutra', () => {
    const habits = [h('a', ['2026-12-07', null])]
    const done = doneIdx({ '2026-12-05': ['a'] })
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows[0].cells[4]).toBe('neutral')
  })

  it('usuário sem hábitos recebe a grade vazia', () => {
    const grid = buildMonthGrid([], new Map(), computeStreak([], new Map(), TODAY), 2026, 12, TODAY)
    expect(grid.rows).toEqual([])
    expect(grid.days).toHaveLength(31)
    expect(grid.dayRow[9]).toBe('pending')
  })
})

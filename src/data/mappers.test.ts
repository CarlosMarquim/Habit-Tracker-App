import { describe, expect, it } from 'vitest'
import {
  baseBlockFromRow, baseBlockToRow, blockTypeFromRow, blockTypeToRow, doneIndexFromRows,
  goalFromRow, goalPatchToRow, goalToRow, habitFromRow, habitToRow, profileFromRow, taskFromRow, taskToRow,
  weekBlockFromRow, weekBlockPatchToRow, weekBlockToRow,
} from './mappers'
import type {
  BaseBlockRow, BlockTypeRow, GoalRow, HabitLogRow, HabitRow, TaskRow, WeekBlockRow,
} from './rows'

const habitRow: HabitRow = {
  id: 'h1', name: 'Correr', icon: 'run', color: '#fff', target_text: '5 km', position: 2,
  periods: [{ start: '2026-12-01', end: '2026-12-05' }, { start: '2026-12-10', end: null }],
}
const typeRow: BlockTypeRow = { id: 't1', name: 'Treino', color: '#f00' }
const baseRow: BaseBlockRow = {
  id: 'b1', weekday: 3, start_time: '06:00', end_time: '07:30', type_id: 't1', detail: 'Natação',
}
const weekRow: WeekBlockRow = {
  id: 'b1@2026-12-23', week_start: '2026-12-21', date: '2026-12-23', start_time: '06:00',
  end_time: '07:30', type_id: 't1', detail: null, done: true, actual_minutes: 80, origin: 'base',
}
const goalRow: GoalRow = {
  id: 'g1', layer: 'week', period: '2026-12-21', title: 'Treinar', kind: 'number', target: 5,
  unit: 'h', manual_progress: 1.5, done: false, parent_id: 'g0', auto_mode: 'hours',
}
const taskRow: TaskRow = {
  id: 'k1', title: 'Pagar conta', due: '2026-12-25', created_at: '2026-12-20T10:00:00.000Z',
  completed_on: '2026-12-21',
}

describe('mapeadores', () => {
  it('perfil', () => {
    expect(profileFromRow({ id: 'u', name: null, theme: 'dark' })).toEqual({ id: 'u', name: null, theme: 'dark' })
  })

  it('ordena os períodos do hábito pelo início', () => {
    const habit = habitFromRow({
      ...habitRow,
      periods: [{ start: '2026-12-10', end: null }, { start: '2026-12-01', end: '2026-12-05' }],
    })
    expect(habit.periods[0].start).toBe('2026-12-01')
    expect(habit.targetText).toBe('5 km')
  })

  it('o hábito não compartilha os períodos com a linha', () => {
    const habit = habitFromRow(habitRow)
    expect(habit.periods).not.toBe(habitRow.periods)
    expect(habitToRow(habit).periods).not.toBe(habit.periods)
  })

  it('normaliza a data de criação da tarefa para UTC com Z', () => {
    expect(taskFromRow({ ...taskRow, created_at: '2026-12-20T10:00:00.123456+00:00' }).createdAt)
      .toBe('2026-12-20T10:00:00.123Z')
    expect(taskFromRow({ ...taskRow, created_at: '2026-12-20T07:00:00-03:00' }).createdAt)
      .toBe('2026-12-20T10:00:00.000Z')
  })

  it('o índice de feitos ignora os desmarcados', () => {
    const rows: HabitLogRow[] = [
      { habit_id: 'a', date: '2026-12-20', done: true },
      { habit_id: 'b', date: '2026-12-20', done: false },
      { habit_id: 'b', date: '2026-12-19', done: false },
    ]
    const index = doneIndexFromRows(rows)
    expect([...(index.get('2026-12-20') ?? [])]).toEqual(['a'])
    expect(index.has('2026-12-19')).toBe(false)
  })

  it('meta guarda o modo automático e copia os tipos ligados', () => {
    const linked = ['t1', 't2']
    const goal = goalFromRow(goalRow, linked)
    expect(goal.autoMode).toBe('hours')
    expect(goal.linkedTypeIds).not.toBe(linked)
    expect(goal.linkedTypeIds).toEqual(linked)
  })

  it('ida e volta não perde nada', () => {
    expect(habitToRow(habitFromRow({ ...habitRow, periods: [...habitRow.periods].reverse() })))
      .toEqual({ ...habitRow, periods: [...habitRow.periods] })
    expect(blockTypeToRow(blockTypeFromRow(typeRow))).toEqual(typeRow)
    expect(baseBlockToRow(baseBlockFromRow(baseRow))).toEqual(baseRow)
    expect(weekBlockToRow(weekBlockFromRow(weekRow))).toEqual(weekRow)
    expect(goalToRow(goalFromRow(goalRow, ['t1']))).toEqual(goalRow)
    expect(taskToRow(taskFromRow(taskRow))).toEqual(taskRow)
  })

  it('o bloco da semana calcula week_start pela data', () => {
    const block = weekBlockFromRow({ ...weekRow, week_start: '2000-01-03' })
    expect(weekBlockToRow(block).week_start).toBe('2026-12-21')
  })

  it('a mudança num bloco da semana leva só os campos presentes, com os nulos', () => {
    expect(weekBlockPatchToRow({ done: false, actualMinutes: null })).toEqual({ done: false, actual_minutes: null })
    expect(weekBlockPatchToRow({ date: '2026-12-24', start: '06:00', end: '07:00', typeId: 't2', detail: null })).toEqual({
      date: '2026-12-24', start_time: '06:00', end_time: '07:00', type_id: 't2', detail: null,
    })
  })

  it('nulos continuam nulos', () => {
    const goal = goalFromRow({ ...goalRow, target: null, unit: null, parent_id: null, auto_mode: null }, [])
    expect(goal).toMatchObject({ target: null, unit: null, parentId: null, autoMode: null })
    const task = taskFromRow({ ...taskRow, due: null, completed_on: null })
    expect(task).toMatchObject({ due: null, completedOn: null })
    expect(baseBlockFromRow({ ...baseRow, detail: null }).detail).toBeNull()
    expect(weekBlockFromRow({ ...weekRow, detail: null, actual_minutes: null }))
      .toMatchObject({ detail: null, actualMinutes: null })
    expect(habitFromRow({ ...habitRow, target_text: null }).targetText).toBeNull()
  })
})

describe('goalPatchToRow', () => {
  it('leva só os campos que vieram, inclusive os vazios, e nunca as ligações', () => {
    expect(goalPatchToRow({ manualProgress: 3 })).toEqual({ manual_progress: 3 })
    expect(goalPatchToRow({ target: null, unit: null, autoMode: null, done: false, linkedTypeIds: ['t1'] })).toEqual({
      target: null, unit: null, auto_mode: null, done: false,
    })
    expect(goalPatchToRow({ layer: 'month', period: '2026-12', title: 'A', kind: 'check', parentId: null })).toEqual({
      layer: 'month', period: '2026-12', title: 'A', kind: 'check', parent_id: null,
    })
  })
})

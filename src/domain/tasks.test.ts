import { describe, expect, it } from 'vitest'
import { groupTasks, nextMonday, taskGroup, tasksDueBetween, urgentTasks, type Task } from './tasks'

const task = (id: string, due: string | null, over: Partial<Task> = {}): Task =>
  ({ id, title: id, due, createdAt: '2026-12-20T10:00:00Z', completedOn: null, ...over })
const WED = '2026-12-23'

describe('tarefas', () => {
  it('agrupa pelo prazo', () => {
    expect([
      taskGroup(task('a', '2026-12-22'), WED), taskGroup(task('b', '2026-12-23'), WED), taskGroup(task('c', '2026-12-24'), WED),
      taskGroup(task('d', '2026-12-27'), WED), taskGroup(task('e', '2026-12-28'), WED), taskGroup(task('f', null), WED),
      taskGroup(task('g', '2026-12-22', { completedOn: '2026-12-22' }), WED),
    ]).toEqual(['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'noDate', 'done'])
  })

  it('no fim de semana, "amanhã" vem antes de "esta semana"', () => {
    expect(taskGroup(task('a', '2026-12-27'), '2026-12-26')).toBe('tomorrow')
    expect(taskGroup(task('b', '2026-12-28'), '2026-12-27')).toBe('tomorrow')
  })

  it('a tarefa muda de grupo quando o dia vira', () => {
    const t = task('a', '2026-12-24')
    expect([taskGroup(t, '2026-12-23'), taskGroup(t, '2026-12-24'), taskGroup(t, '2026-12-25')]).toEqual(['tomorrow', 'today', 'overdue'])
  })

  it('ordena pelo prazo e depois pela criação', () => {
    const tasks = [
      task('late2', '2026-12-21'),
      task('late1b', '2026-12-20', { createdAt: '2026-12-20T12:00:00Z' }),
      task('late1a', '2026-12-20', { createdAt: '2026-12-19T12:00:00Z' }),
    ]
    expect(groupTasks(tasks, WED).overdue.map((t) => t.id)).toEqual(['late1a', 'late1b', 'late2'])
  })

  it('urgentes são as atrasadas, as de hoje e as de amanhã', () => {
    const tasks = [
      task('week', '2026-12-27'), task('tomorrow', '2026-12-24'), task('none', null),
      task('late', '2026-12-22'), task('today', '2026-12-23'), task('done', '2026-12-23', { completedOn: '2026-12-23' }),
    ]
    expect(urgentTasks(tasks, WED).map((t) => t.id)).toEqual(['late', 'today', 'tomorrow'])
  })

  it('as que vencem num período são as pendentes, com as duas pontas dentro, por prazo', () => {
    const tasks = [
      task('sunday', '2026-12-27'), task('monday', '2026-12-21'), task('before', '2026-12-20'), task('after', '2026-12-28'),
      task('none', null), task('done', '2026-12-23', { completedOn: '2026-12-23' }),
    ]
    expect(tasksDueBetween(tasks, '2026-12-21', '2026-12-27').map((t) => t.id)).toEqual(['monday', 'sunday'])
  })

  it('sem tarefas, todos os grupos ficam vazios', () => {
    expect(Object.values(groupTasks([], WED)).every((g) => g.length === 0)).toBe(true)
    expect(urgentTasks([], WED)).toEqual([])
  })
})

describe('próxima segunda', () => {
  it('é sempre depois de hoje', () => {
    expect(nextMonday('2026-12-21')).toBe('2026-12-28')
    expect(nextMonday('2026-12-20')).toBe('2026-12-21')
    expect(nextMonday('2026-12-23')).toBe('2026-12-28')
  })
})

import { addDays, weekStart, type CalendarDate } from './dates'

export interface Task {
  id: string
  title: string
  due: CalendarDate | null
  createdAt: string // ISO 8601
  completedOn: CalendarDate | null
}

/** A segunda-feira seguinte; numa segunda, a próxima. */
export function nextMonday(today: CalendarDate): CalendarDate {
  return addDays(weekStart(today), 7)
}

export type TaskGroup = 'overdue' | 'today' | 'tomorrow' | 'thisWeek' | 'later' | 'noDate' | 'done'

export const TASK_GROUP_ORDER: TaskGroup[] = ['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'noDate', 'done']

export function taskGroup(task: Task, today: CalendarDate): TaskGroup {
  if (task.completedOn !== null) return 'done'
  if (task.due === null) return 'noDate'
  if (task.due < today) return 'overdue'
  if (task.due === today) return 'today'
  if (task.due === addDays(today, 1)) return 'tomorrow'
  if (task.due <= addDays(weekStart(today), 6)) return 'thisWeek'
  return 'later'
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function compareByDue(a: Task, b: Task): number {
  return compareText(a.due ?? '', b.due ?? '') || compareText(a.createdAt, b.createdAt)
}

function compareDone(a: Task, b: Task): number {
  return compareText(b.completedOn ?? '', a.completedOn ?? '')
}

export function groupTasks(tasks: Task[], today: CalendarDate): Record<TaskGroup, Task[]> {
  const groups: Record<TaskGroup, Task[]> = {
    overdue: [], today: [], tomorrow: [], thisWeek: [], later: [], noDate: [], done: [],
  }
  for (const task of tasks) groups[taskGroup(task, today)].push(task)
  for (const key of TASK_GROUP_ORDER) groups[key].sort(key === 'done' ? compareDone : compareByDue)
  return groups
}

export function urgentTasks(tasks: Task[], today: CalendarDate): Task[] {
  const groups = groupTasks(tasks, today)
  return [...groups.overdue, ...groups.today, ...groups.tomorrow]
}

/** As pendentes que vencem de `from` a `to`, com as duas pontas, por prazo. */
export function tasksDueBetween(tasks: Task[], from: CalendarDate, to: CalendarDate): Task[] {
  return tasks
    .filter((task) => task.completedOn === null && task.due !== null && task.due >= from && task.due <= to)
    .sort(compareByDue)
}
